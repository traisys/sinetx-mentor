import { execFile } from 'node:child_process';
import { copyFile, stat } from 'node:fs/promises';
import { extname } from 'node:path';
import { promisify } from 'node:util';
import { parseTsharkFieldLine } from '../../../shared/captureParsers';
import type {
  CapturedPacketSummary,
  DisplayFilterResult,
  PacketDissectionResult
} from '../../../shared/captureTypes';
import {
  parseTsharkHexDump,
  parseTsharkPdml,
  validateDisplayFilter,
  validateFrameNumber
} from '../../../shared/packetDissector';

const execFileAsync = promisify(execFile);

export const MAX_OPEN_PCAP_BYTES = 100 * 1024 * 1024; // 100 MB safety cap

export const TSHARK_SUMMARY_FIELD_ARGS = [
  '-n',
  '-T',
  'fields',
  '-E',
  'separator=\t',
  '-e',
  'frame.number',
  '-e',
  'frame.time_relative',
  '-e',
  'frame.time_epoch',
  '-e',
  '_ws.col.Source',
  '-e',
  '_ws.col.Destination',
  '-e',
  '_ws.col.Protocol',
  '-e',
  'frame.len',
  '-e',
  '_ws.col.Info',
  '-e',
  'eth.src',
  '-e',
  'eth.dst'
] as const;

function cleanTsharkError(error: unknown): string {
  if (error && typeof error === 'object' && 'stderr' in error) {
    const stderr = String((error as { stderr?: unknown }).stderr ?? '').trim();
    if (stderr) {
      const firstMeaningful = stderr
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .slice(0, 3)
        .join(' ');
      if (firstMeaningful) return firstMeaningful;
    }
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Decodes a single frame from a `.pcap` or `.pcapng` file into Wireshark's
 * full protocol detail tree (`-T pdml`) and raw frame bytes (`-x -q`).
 */
export async function inspectFrameFromPcap(
  tsharkPath: string,
  captureFilePath: string,
  rawFrameNumber: number
): Promise<PacketDissectionResult> {
  const frameNumber = validateFrameNumber(rawFrameNumber);
  if (!frameNumber) {
    return {
      ok: false,
      frameNumber: Number(rawFrameNumber) || 0,
      layers: [],
      rawBytes: [],
      byteLength: 0,
      error: 'Invalid frame number.'
    };
  }

  const filterExpr = `frame.number == ${frameNumber}`;

  try {
    const [pdmlRes, hexRes] = await Promise.all([
      execFileAsync(tsharkPath, ['-r', captureFilePath, '-Y', filterExpr, '-T', 'pdml'], {
        windowsHide: true,
        timeout: 12000,
        maxBuffer: 12 * 1024 * 1024
      }),
      execFileAsync(tsharkPath, ['-r', captureFilePath, '-Y', filterExpr, '-x', '-q'], {
        windowsHide: true,
        timeout: 12000,
        maxBuffer: 8 * 1024 * 1024
      })
    ]);

    const layers = parseTsharkPdml(pdmlRes.stdout);
    const rawBytes = parseTsharkHexDump(hexRes.stdout);

    if (layers.length === 0 && rawBytes.length === 0) {
      return {
        ok: false,
        frameNumber,
        layers: [],
        rawBytes: [],
        byteLength: 0,
        error: `Frame #${frameNumber} was not found in the capture file yet.`
      };
    }

    return {
      ok: true,
      frameNumber,
      layers,
      rawBytes,
      byteLength: rawBytes.length
    };
  } catch (error) {
    return {
      ok: false,
      frameNumber,
      layers: [],
      rawBytes: [],
      byteLength: 0,
      error: cleanTsharkError(error)
    };
  }
}

/**
 * Runs a real Wireshark display filter (`-Y`) against the active capture file
 * and returns the matching 1-based frame numbers or the syntax error message.
 */
export async function evaluateDisplayFilterOnPcap(
  tsharkPath: string,
  captureFilePath: string,
  rawExpression: string
): Promise<DisplayFilterResult> {
  const expression = validateDisplayFilter(rawExpression);
  if (expression === null) {
    return {
      ok: false,
      expression: String(rawExpression ?? ''),
      matchedFrames: [],
      error: 'Invalid display filter expression.'
    };
  }

  if (expression.length === 0) {
    return { ok: true, expression: '', matchedFrames: [] };
  }

  try {
    const { stdout } = await execFileAsync(
      tsharkPath,
      ['-r', captureFilePath, '-Y', expression, '-T', 'fields', '-e', 'frame.number'],
      {
        windowsHide: true,
        timeout: 15000,
        maxBuffer: 12 * 1024 * 1024
      }
    );

    const matchedFrames: number[] = [];
    for (const line of stdout.split(/\r?\n/)) {
      const n = Number.parseInt(line.trim(), 10);
      if (Number.isFinite(n) && n > 0) {
        matchedFrames.push(n);
      }
    }

    return {
      ok: true,
      expression,
      matchedFrames
    };
  } catch (error) {
    return {
      ok: false,
      expression,
      matchedFrames: [],
      error: cleanTsharkError(error)
    };
  }
}

/**
 * Loads packet summaries from an existing `.pcap` / `.pcapng` / `.cap` file.
 */
export async function readPacketsFromPcapFile(
  tsharkPath: string,
  filePath: string,
  maxPackets: number
): Promise<{ packets: CapturedPacketSummary[]; totalPackets: number; truncated: boolean }> {
  const info = await stat(filePath);
  if (info.size > MAX_OPEN_PCAP_BYTES) {
    throw new Error(
      `Capture file is too large (${Math.round(info.size / (1024 * 1024))} MB; maximum is ${Math.round(MAX_OPEN_PCAP_BYTES / (1024 * 1024))} MB).`
    );
  }

  const { stdout } = await execFileAsync(
    tsharkPath,
    ['-r', filePath, ...TSHARK_SUMMARY_FIELD_ARGS],
    {
      windowsHide: true,
      timeout: 30000,
      maxBuffer: 32 * 1024 * 1024
    }
  );

  const packets: CapturedPacketSummary[] = [];
  let totalPackets = 0;
  let truncated = false;

  for (const line of stdout.split(/\r?\n/)) {
    const pkt = parseTsharkFieldLine(line);
    if (!pkt) continue;
    totalPackets += 1;
    if (packets.length < maxPackets) {
      packets.push(pkt);
    } else {
      truncated = true;
    }
  }

  return { packets, totalPackets, truncated };
}

/**
 * Exports the active capture file to `.pcapng` (direct copy) or legacy `.pcap`
 * (converted via `tshark -F pcap`).
 */
export async function exportPcapFile(
  tsharkPath: string | null,
  sourcePath: string,
  destinationPath: string
): Promise<void> {
  const targetExt = extname(destinationPath).toLowerCase();
  const sourceExt = extname(sourcePath).toLowerCase();

  if (targetExt === '.pcap' && sourceExt !== '.pcap') {
    if (!tsharkPath) {
      throw new Error('tshark.exe is required to convert capture to legacy .pcap format.');
    }
    await execFileAsync(tsharkPath, ['-r', sourcePath, '-F', 'pcap', '-w', destinationPath], {
      windowsHide: true,
      timeout: 30000,
      maxBuffer: 4 * 1024 * 1024
    });
    return;
  }

  await copyFile(sourcePath, destinationPath);
}
