import { spawn, type ChildProcess } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  unlinkSync,
  type WriteStream
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { APP_CONFIG } from '../../../shared/appConfig';
import {
  isBenignCaptureStderr,
  parseTsharkFieldLine,
  validateInterfaceId
} from '../../../shared/captureParsers';
import type {
  CapturePacketBatchEvent,
  CaptureStartOptions,
  CaptureStatusSnapshot,
  CapturedPacketSummary,
  DisplayFilterResult,
  OpenPcapResult,
  PacketDissectionResult
} from '../../../shared/captureTypes';
import { detectCaptureEnvironment } from './environment';
import {
  TSHARK_SUMMARY_FIELD_ARGS,
  evaluateDisplayFilterOnPcap,
  exportPcapFile,
  inspectFrameFromPcap,
  readPacketsFromPcapFile
} from './pcapOperations';
import { CaptureProcessRegistry } from './processRegistry';

export interface CaptureManagerCallbacks {
  onPackets: (batch: CapturePacketBatchEvent) => void;
  onState: (status: CaptureStatusSnapshot) => void;
  onLog?: (message: string) => void;
}

export function buildTsharkCaptureArgs(interfaceId: string): string[] {
  const validated = validateInterfaceId(interfaceId);
  if (!validated) {
    throw new Error('Invalid capture interface identifier.');
  }
  return ['-i', validated, '-l', ...TSHARK_SUMMARY_FIELD_ARGS];
}

export function buildDumpcapPipeArgs(interfaceId: string): string[] {
  const validated = validateInterfaceId(interfaceId);
  if (!validated) {
    throw new Error('Invalid capture interface identifier.');
  }
  return ['-i', validated, '-q', '-w', '-'];
}

export class CaptureManager {
  private readonly registry = new CaptureProcessRegistry();
  private readonly callbacks: CaptureManagerCallbacks;
  private activeTshark: ChildProcess | null = null;
  private activeDumpcap: ChildProcess | null = null;
  private pcapWriteStream: WriteStream | null = null;
  private activeCaptureFilePath: string | null = null;
  private isTempCaptureFile = false;
  private flushTimer: NodeJS.Timeout | null = null;
  private pendingPackets: CapturedPacketSummary[] = [];
  private stdoutRemainder = '';
  private stoppingManually = false;
  private recentTimestamps: number[] = [];

  private status: CaptureStatusSnapshot = {
    sessionId: null,
    state: 'idle',
    interfaceId: null,
    adapterLabel: null,
    startedAt: null,
    totalCaptured: 0,
    packetsPerSecond: 0,
    lastError: null,
    hasCaptureFile: false,
    openedFileName: null
  };

  constructor(callbacks: CaptureManagerCallbacks) {
    this.callbacks = callbacks;
  }

  getStatus(): CaptureStatusSnapshot {
    return { ...this.status };
  }

  getActiveProcessCount(): number {
    return this.registry.activeCount;
  }

  getActiveCaptureFilePath(): string | null {
    return this.activeCaptureFilePath && existsSync(this.activeCaptureFilePath)
      ? this.activeCaptureFilePath
      : null;
  }

  private emitStatus(): void {
    this.callbacks.onState({ ...this.status });
  }

  private computePacketsPerSecond(now: number): number {
    const cutoff = now - 1000;
    while (this.recentTimestamps.length > 0 && this.recentTimestamps[0] < cutoff) {
      this.recentTimestamps.shift();
    }
    return this.recentTimestamps.length;
  }

  private flushBatch(): void {
    if (this.pendingPackets.length === 0 || !this.status.sessionId) return;
    const now = Date.now();
    const batch = this.pendingPackets;
    this.pendingPackets = [];
    this.status.packetsPerSecond = this.computePacketsPerSecond(now);
    this.callbacks.onPackets({
      sessionId: this.status.sessionId,
      packets: batch,
      totalCaptured: this.status.totalCaptured,
      packetsPerSecond: this.status.packetsPerSecond
    });
  }

  private stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  private closeWriteStream(): void {
    if (this.pcapWriteStream) {
      try {
        this.pcapWriteStream.end();
      } catch {
        // Ignore stream close errors.
      }
      this.pcapWriteStream = null;
    }
  }

  private cleanupTempCaptureFile(): void {
    this.closeWriteStream();
    if (this.isTempCaptureFile && this.activeCaptureFilePath) {
      try {
        if (existsSync(this.activeCaptureFilePath)) {
          unlinkSync(this.activeCaptureFilePath);
        }
      } catch {
        // Ignore locked temp file cleanup errors.
      }
    }
    this.activeCaptureFilePath = null;
    this.isTempCaptureFile = false;
  }

  async start(
    options: CaptureStartOptions,
    customWiresharkPath = ''
  ): Promise<CaptureStatusSnapshot> {
    const interfaceId = validateInterfaceId(options.interfaceId);
    if (!interfaceId) {
      throw new Error('Invalid network adapter identifier.');
    }

    if (this.activeTshark || this.activeDumpcap) {
      await this.stop();
    }

    const env = await detectCaptureEnvironment(customWiresharkPath);
    if (!env.ready || !env.tshark.path) {
      const errorMessage =
        env.summaryError ?? 'Capture tools (Npcap / tshark.exe) are not available.';
      this.status = {
        sessionId: null,
        state: 'error',
        interfaceId,
        adapterLabel: options.adapterLabel ?? interfaceId,
        startedAt: null,
        totalCaptured: 0,
        packetsPerSecond: 0,
        lastError: errorMessage,
        hasCaptureFile: false,
        openedFileName: null
      };
      this.emitStatus();
      throw new Error(errorMessage);
    }

    this.cleanupTempCaptureFile();

    const sessionId = `cap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const adapterLabel = (options.adapterLabel ?? interfaceId).slice(0, 120);
    const useDumpcapTee = Boolean(env.dumpcap.found && env.dumpcap.path);

    let tempFilePath: string | null = null;
    if (useDumpcapTee) {
      const captureDir = join(tmpdir(), 'sinetx-captures');
      mkdirSync(captureDir, { recursive: true });
      tempFilePath = join(captureDir, `${sessionId}.pcapng`);
      this.pcapWriteStream = createWriteStream(tempFilePath);
      this.activeCaptureFilePath = tempFilePath;
      this.isTempCaptureFile = true;
    }

    this.stoppingManually = false;
    this.pendingPackets = [];
    this.stdoutRemainder = '';
    this.recentTimestamps = [];

    this.status = {
      sessionId,
      state: 'starting',
      interfaceId,
      adapterLabel,
      startedAt: new Date().toISOString(),
      totalCaptured: 0,
      packetsPerSecond: 0,
      lastError: null,
      hasCaptureFile: Boolean(tempFilePath),
      openedFileName: null
    };
    this.emitStatus();

    const stderrErrors: string[] = [];

    let tshark: ChildProcess;
    if (useDumpcapTee && env.dumpcap.path) {
      const dumpcap = spawn(env.dumpcap.path, buildDumpcapPipeArgs(interfaceId), {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      tshark = spawn(env.tshark.path, ['-r', '-', '-l', ...TSHARK_SUMMARY_FIELD_ARGS], {
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      this.activeDumpcap = dumpcap;
      this.activeTshark = tshark;
      this.registry.register(dumpcap);
      this.registry.register(tshark);

      const writeStream = this.pcapWriteStream;
      dumpcap.stdout?.on('data', (chunk: Buffer) => {
        if (this.status.sessionId !== sessionId) return;
        if (writeStream && !writeStream.destroyed) {
          writeStream.write(chunk);
        }
        if (tshark.stdin && !tshark.stdin.destroyed && tshark.stdin.writable) {
          tshark.stdin.write(chunk);
        }
      });

      dumpcap.stderr?.setEncoding('utf8');
      dumpcap.stderr?.on('data', (chunk: string) => {
        if (this.status.sessionId !== sessionId) return;
        for (const rawLine of chunk.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line) continue;
          if (/^Capturing on\s+/i.test(line) && this.status.state === 'starting') {
            this.status.state = 'running';
            this.emitStatus();
            continue;
          }
          if (!isBenignCaptureStderr(line)) {
            stderrErrors.push(line);
          }
        }
      });

      dumpcap.once('error', (error: Error) => {
        stderrErrors.push(`dumpcap failed: ${error.message}`);
      });

      dumpcap.once('close', () => {
        if (tshark.stdin && !tshark.stdin.destroyed) {
          tshark.stdin.end();
        }
        this.closeWriteStream();
      });

      tshark.stdin?.on('error', () => {
        // Ignore EPIPE when stopping capture cleanly.
      });

      this.callbacks.onLog?.(
        `Capture started (dumpcap tee) | session=${sessionId} | adapter="${adapterLabel}" | dumpcapPid=${dumpcap.pid ?? '?'} | tsharkPid=${tshark.pid ?? '?'}`
      );
    } else {
      tshark = spawn(env.tshark.path, buildTsharkCaptureArgs(interfaceId), {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      this.activeTshark = tshark;
      this.registry.register(tshark);
      this.callbacks.onLog?.(
        `Capture started (direct tshark) | session=${sessionId} | adapter="${adapterLabel}" | pid=${tshark.pid ?? '?'}`
      );
    }

    this.flushTimer = setInterval(() => {
      if (this.pendingPackets.length > 0) {
        this.flushBatch();
      } else if (this.status.state === 'running') {
        const nextRate = this.computePacketsPerSecond(Date.now());
        if (nextRate !== this.status.packetsPerSecond) {
          this.status.packetsPerSecond = nextRate;
          this.emitStatus();
        }
      }
    }, APP_CONFIG.capture.batchFlushMs);

    tshark.stdout?.setEncoding('utf8');
    tshark.stdout?.on('data', (chunk: string) => {
      if (this.status.sessionId !== sessionId) return;
      if (this.status.state === 'starting') {
        this.status.state = 'running';
        this.emitStatus();
      }
      const combined = this.stdoutRemainder + chunk;
      const lines = combined.split(/\r?\n/);
      this.stdoutRemainder = lines.pop() ?? '';

      const now = Date.now();
      for (const line of lines) {
        const packet = parseTsharkFieldLine(line);
        if (!packet) continue;
        this.status.totalCaptured += 1;
        this.recentTimestamps.push(now);
        this.pendingPackets.push(packet);
        if (this.pendingPackets.length >= APP_CONFIG.capture.batchMaxItems) {
          this.flushBatch();
        }
      }
    });

    tshark.stderr?.setEncoding('utf8');
    tshark.stderr?.on('data', (chunk: string) => {
      if (this.status.sessionId !== sessionId) return;
      for (const rawLine of chunk.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        if (/^Capturing on\s+/i.test(line) && this.status.state === 'starting') {
          this.status.state = 'running';
          this.emitStatus();
          continue;
        }
        if (!isBenignCaptureStderr(line)) {
          stderrErrors.push(line);
        }
      }
    });

    tshark.once('error', (error: Error) => {
      if (this.status.sessionId !== sessionId) return;
      this.stopFlushTimer();
      this.closeWriteStream();
      this.activeTshark = null;
      this.activeDumpcap = null;
      this.status = {
        ...this.status,
        state: 'error',
        packetsPerSecond: 0,
        lastError: `Capture process failed to start: ${error.message}`
      };
      this.callbacks.onLog?.(`Capture error | session=${sessionId} | ${error.message}`);
      this.emitStatus();
    });

    tshark.once('close', (code) => {
      if (this.status.sessionId !== sessionId) return;
      if (this.stdoutRemainder.trim().length > 0) {
        const lastPacket = parseTsharkFieldLine(this.stdoutRemainder);
        if (lastPacket) {
          this.status.totalCaptured += 1;
          this.pendingPackets.push(lastPacket);
        }
        this.stdoutRemainder = '';
      }
      this.flushBatch();
      this.stopFlushTimer();
      this.closeWriteStream();
      this.activeTshark = null;
      this.activeDumpcap = null;

      if (this.stoppingManually) {
        this.status = {
          ...this.status,
          state: 'idle',
          packetsPerSecond: 0,
          hasCaptureFile: Boolean(this.getActiveCaptureFilePath())
        };
        this.callbacks.onLog?.(
          `Capture stopped | session=${sessionId} | packets=${this.status.totalCaptured}`
        );
      } else if (code !== 0 || stderrErrors.length > 0) {
        const detail =
          stderrErrors.slice(-3).join(' ') || `Capture process exited unexpectedly (code ${code}).`;
        this.status = {
          ...this.status,
          state: 'error',
          packetsPerSecond: 0,
          lastError: detail,
          hasCaptureFile: Boolean(this.getActiveCaptureFilePath())
        };
        this.callbacks.onLog?.(
          `Capture exited with error | session=${sessionId} | code=${code} | ${detail}`
        );
      } else {
        this.status = {
          ...this.status,
          state: 'idle',
          packetsPerSecond: 0,
          hasCaptureFile: Boolean(this.getActiveCaptureFilePath())
        };
        this.callbacks.onLog?.(
          `Capture ended | session=${sessionId} | packets=${this.status.totalCaptured}`
        );
      }
      this.emitStatus();
    });

    setTimeout(() => {
      if (
        this.status.sessionId === sessionId &&
        this.status.state === 'starting' &&
        (this.activeTshark || this.activeDumpcap)
      ) {
        this.status.state = 'running';
        this.emitStatus();
      }
    }, 500);

    return this.getStatus();
  }

  async stop(): Promise<CaptureStatusSnapshot> {
    const dumpcap = this.activeDumpcap;
    const tshark = this.activeTshark;

    if (!dumpcap && !tshark) {
      if (this.status.state !== 'idle') {
        this.status = {
          ...this.status,
          state: 'idle',
          packetsPerSecond: 0,
          hasCaptureFile: Boolean(this.getActiveCaptureFilePath())
        };
        this.emitStatus();
      }
      return this.getStatus();
    }

    this.stoppingManually = true;
    this.status = { ...this.status, state: 'stopping', packetsPerSecond: 0 };
    this.emitStatus();

    // Terminate dumpcap first so stdin EOF reaches tshark cleanly and flushes final packets.
    if (dumpcap) {
      await this.registry.terminateProcess(dumpcap);
    }
    this.closeWriteStream();
    if (tshark) {
      await this.registry.terminateProcess(tshark);
    }

    this.stopFlushTimer();
    this.flushBatch();
    this.activeDumpcap = null;
    this.activeTshark = null;
    this.status = {
      ...this.status,
      state: 'idle',
      packetsPerSecond: 0,
      hasCaptureFile: Boolean(this.getActiveCaptureFilePath())
    };
    this.emitStatus();
    return this.getStatus();
  }

  async inspectPacket(
    frameNumber: number,
    customWiresharkPath = ''
  ): Promise<PacketDissectionResult> {
    const capturePath = this.getActiveCaptureFilePath();
    if (!capturePath) {
      return {
        ok: false,
        frameNumber,
        layers: [],
        rawBytes: [],
        byteLength: 0,
        error: 'No active capture file is available for deep packet inspection.'
      };
    }
    const env = await detectCaptureEnvironment(customWiresharkPath);
    if (!env.tshark.path) {
      return {
        ok: false,
        frameNumber,
        layers: [],
        rawBytes: [],
        byteLength: 0,
        error: 'tshark.exe was not found.'
      };
    }
    return inspectFrameFromPcap(env.tshark.path, capturePath, frameNumber);
  }

  async applyDisplayFilter(
    expression: string,
    customWiresharkPath = ''
  ): Promise<DisplayFilterResult> {
    const trimmed = expression.trim();
    if (!trimmed) {
      return { ok: true, expression: '', matchedFrames: [] };
    }
    const capturePath = this.getActiveCaptureFilePath();
    if (!capturePath) {
      return {
        ok: false,
        expression: trimmed,
        matchedFrames: [],
        error: 'No active capture file is available for display filtering.'
      };
    }
    const env = await detectCaptureEnvironment(customWiresharkPath);
    if (!env.tshark.path) {
      return {
        ok: false,
        expression: trimmed,
        matchedFrames: [],
        error: 'tshark.exe was not found.'
      };
    }
    return evaluateDisplayFilterOnPcap(env.tshark.path, capturePath, trimmed);
  }

  async openPcapFile(
    filePath: string,
    maxPackets: number,
    customWiresharkPath = ''
  ): Promise<OpenPcapResult> {
    if (this.activeDumpcap || this.activeTshark) {
      await this.stop();
    }

    const env = await detectCaptureEnvironment(customWiresharkPath);
    if (!env.tshark.path) {
      return {
        ok: false,
        message: 'tshark.exe is required to open PCAP/PCAPNG files.'
      };
    }

    try {
      const { packets, totalPackets, truncated } = await readPacketsFromPcapFile(
        env.tshark.path,
        filePath,
        maxPackets
      );

      this.cleanupTempCaptureFile();
      this.activeCaptureFilePath = filePath;
      this.isTempCaptureFile = false;

      const fileName = basename(filePath);
      this.status = {
        sessionId: `file-${Date.now()}`,
        state: 'idle',
        interfaceId: null,
        adapterLabel: fileName,
        startedAt: null,
        totalCaptured: totalPackets,
        packetsPerSecond: 0,
        lastError: null,
        hasCaptureFile: true,
        openedFileName: fileName
      };
      this.emitStatus();
      this.callbacks.onLog?.(
        `PCAP opened | file="${fileName}" | packets=${totalPackets} | truncated=${truncated}`
      );

      return {
        ok: true,
        fileName,
        packets,
        totalPackets,
        truncated,
        message: truncated
          ? `Loaded ${packets.length.toLocaleString()} of ${totalPackets.toLocaleString()} packets from ${fileName}.`
          : `Loaded ${totalPackets.toLocaleString()} packets from ${fileName}.`
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.callbacks.onLog?.(`PCAP open failed | file="${basename(filePath)}" | ${message}`);
      return { ok: false, message };
    }
  }

  async saveActivePcap(
    destinationPath: string,
    customWiresharkPath = ''
  ): Promise<{ ok: boolean; message: string }> {
    const sourcePath = this.getActiveCaptureFilePath();
    if (!sourcePath) {
      return { ok: false, message: 'There is no captured traffic to save.' };
    }
    const env = await detectCaptureEnvironment(customWiresharkPath);
    try {
      await exportPcapFile(env.tshark.path, sourcePath, destinationPath);
      this.callbacks.onLog?.(`PCAP saved | destination="${destinationPath}"`);
      return { ok: true, message: `Capture saved to ${destinationPath}` };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.callbacks.onLog?.(`PCAP save failed | ${message}`);
      return { ok: false, message: `Could not save capture: ${message}` };
    }
  }

  async shutdown(): Promise<void> {
    this.stoppingManually = true;
    this.stopFlushTimer();
    await this.registry.terminateAll();
    this.activeDumpcap = null;
    this.activeTshark = null;
    this.cleanupTempCaptureFile();
  }

  shutdownSync(): void {
    this.stoppingManually = true;
    this.stopFlushTimer();
    this.registry.terminateAllSync();
    this.activeDumpcap = null;
    this.activeTshark = null;
    this.cleanupTempCaptureFile();
  }
}
