import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { detectCaptureEnvironment } from '../capture';
import { parseTsharkHttpTlsLines } from '../../../shared/httpParsers';
import type { PcapHttpExtractionResult } from '../../../shared/httpTypes';

const execFileAsync = promisify(execFile);

export async function extractHttpAndTlsFromPcap(
  pcapFilePath: string | null,
  customWiresharkDir?: string
): Promise<PcapHttpExtractionResult> {
  if (!pcapFilePath || !existsSync(pcapFilePath)) {
    return {
      ok: false,
      sourceFile: null,
      httpEntries: [],
      tlsEntries: [],
      error: 'No active capture or opened PCAP file is loaded. Capture traffic or open a PCAP in Packet Analyzer first.'
    };
  }

  const env = await detectCaptureEnvironment(customWiresharkDir);
  if (!env.tshark.found || !env.tshark.path) {
    return {
      ok: false,
      sourceFile: basename(pcapFilePath),
      httpEntries: [],
      tlsEntries: [],
      error: 'TShark executable was not found. Configure Wireshark path in Settings.'
    };
  }

  const args = [
    '-r',
    pcapFilePath,
    '-Y',
    'http || tls.handshake.extensions_server_name',
    '-T',
    'fields',
    '-E',
    'separator=\t',
    '-E',
    'occurrence=f',
    '-e',
    'frame.number',
    '-e',
    'frame.time_relative',
    '-e',
    'ip.src',
    '-e',
    'tcp.srcport',
    '-e',
    'ip.dst',
    '-e',
    'tcp.dstport',
    '-e',
    'http.request.method',
    '-e',
    'http.host',
    '-e',
    'http.request.uri',
    '-e',
    'http.response.code',
    '-e',
    'http.content_type',
    '-e',
    'http.time',
    '-e',
    'http.user_agent',
    '-e',
    'tls.handshake.extensions_server_name',
    '-e',
    'tls.handshake.version',
    '-e',
    'tls.handshake.extensions_alpn_str'
  ];

  try {
    const res = await execFileAsync(env.tshark.path, args, {
      windowsHide: true,
      timeout: 12000,
      maxBuffer: 8 * 1024 * 1024
    });
    const parsed = parseTsharkHttpTlsLines(res.stdout);
    return {
      ok: true,
      sourceFile: basename(pcapFilePath),
      httpEntries: parsed.httpEntries.slice(0, 500),
      tlsEntries: parsed.tlsEntries.slice(0, 500)
    };
  } catch (err) {
    return {
      ok: false,
      sourceFile: basename(pcapFilePath),
      httpEntries: [],
      tlsEntries: [],
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
