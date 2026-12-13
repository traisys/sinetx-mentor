import { APP_CONFIG } from './appConfig';
import type { CapturedPacketSummary } from './captureTypes';

export interface ParsedCaptureInterface {
  captureIndex: number;
  id: string;
  friendlyName: string;
  guid: string | null;
  isLoopback: boolean;
}

const EXTCAP_PREFIXES = new Set([
  'etwdump',
  'randpkt',
  'sshdump',
  'udpdump',
  'wifidump',
  'ciscodump',
  'dpauxmon',
  'sdjournal'
]);

const GUID_REGEX = /\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}/;

/**
 * Validates a capture interface identifier before passing it to `tshark` / `dumpcap`.
 * Rejects leading dashes (flag injection), whitespace, quotes, and shell metacharacters.
 */
export function validateInterfaceId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 160) return null;
  if (trimmed.startsWith('-')) return null;
  // Allow NPF device paths (\Device\NPF_{GUID}, \Device\NPF_Loopback), numeric indices, or plain adapter IDs.
  if (!/^[A-Za-z0-9\\_{}.:-]+$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Validates an optional user-supplied Wireshark directory path.
 * Empty string means "clear override / auto-detect".
 */
export function validateWiresharkDir(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/[\0\r\n]/.test(value)) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return '';
  if (trimmed.length > 260) return null;
  if (/[<>|"?*]/.test(trimmed)) return null;
  return trimmed;
}

export function clampMaxPacketBuffer(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return APP_CONFIG.capture.defaultMaxBuffer;
  return Math.max(
    APP_CONFIG.capture.minMaxBuffer,
    Math.min(APP_CONFIG.capture.maxMaxBuffer, Math.round(num))
  );
}

/**
 * Parses `tshark -D` or `dumpcap -D` output lines like:
 *   4. \Device\NPF_{0707E945-B577-4FA5-8773-683B20917037} (Ethernet)
 */
export function parseTsharkInterfaceList(stdout: string): ParsedCaptureInterface[] {
  const results: ParsedCaptureInterface[] = [];
  const lines = stdout.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\d+)\.\s+(\S+)(?:\s+\((.+)\))?$/.exec(line);
    if (!match) continue;

    const captureIndex = Number(match[1]);
    const id = match[2];
    const friendlyName = (match[3] ?? id).trim();

    if (EXTCAP_PREFIXES.has(id.toLowerCase())) continue;
    if (!validateInterfaceId(id)) continue;

    const guidMatch = GUID_REGEX.exec(id);
    const isLoopback =
      id.toLowerCase().includes('loopback') || friendlyName.toLowerCase().includes('loopback');

    results.push({
      captureIndex,
      id,
      friendlyName,
      guid: guidMatch ? guidMatch[0].toUpperCase() : null,
      isLoopback
    });
  }

  return results;
}

/** Extracts version string from `tshark --version` or `dumpcap --version` stdout. */
export function parseTsharkVersion(stdout: string): string | null {
  const firstLine = stdout.split(/\r?\n/).find((line) => line.trim().length > 0);
  if (!firstLine) return null;
  const match = /(\d+\.\d+\.\d+)/.exec(firstLine);
  return match ? match[1] : firstLine.trim();
}

/**
 * Parses one tab-separated packet line produced by:
 *   tshark -l -n -T fields -E separator=\t
 *     -e frame.number -e frame.time_relative -e frame.time_epoch
 *     -e _ws.col.Source -e _ws.col.Destination -e _ws.col.Protocol
 *     -e frame.len -e _ws.col.Info -e eth.src -e eth.dst
 */
export function parseTsharkFieldLine(line: string): CapturedPacketSummary | null {
  if (!line || line.trim().length === 0) return null;
  const cols = line.split('\t');
  if (cols.length < 7) return null;

  const no = Number.parseInt(cols[0], 10);
  if (!Number.isFinite(no) || no <= 0) return null;

  const timeRelative = Number.parseFloat(cols[1]);
  const timestampEpoch = Number.parseFloat(cols[2]);
  const source = (cols[3] ?? '').trim() || '—';
  const destination = (cols[4] ?? '').trim() || '—';
  const protocol = (cols[5] ?? '').trim() || 'UNKNOWN';
  const length = Number.parseInt(cols[6], 10);

  // If _ws.col.Info itself contained tabs, preserve trailing eth.src / eth.dst cleanly.
  let info = '';
  let srcMac: string | undefined;
  let dstMac: string | undefined;
  if (cols.length >= 10) {
    dstMac = cols[cols.length - 1]?.trim() || undefined;
    srcMac = cols[cols.length - 2]?.trim() || undefined;
    info = cols.slice(7, cols.length - 2).join(' ').trim();
  } else {
    info = (cols[7] ?? '').trim();
    srcMac = cols[8]?.trim() || undefined;
    dstMac = cols[9]?.trim() || undefined;
  }

  return {
    no,
    timeRelative: Number.isFinite(timeRelative) ? timeRelative : 0,
    timestampEpoch: Number.isFinite(timestampEpoch) ? timestampEpoch : 0,
    source,
    destination,
    protocol,
    length: Number.isFinite(length) && length >= 0 ? length : 0,
    info,
    srcMac,
    dstMac
  };
}

/** Classifies whether a stderr line from tshark/dumpcap is benign progress output. */
export function isBenignCaptureStderr(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  return (
    /^Capturing on\s+/i.test(trimmed) ||
    /^\d+\s+packets?\s+captured/i.test(trimmed) ||
    /^Packets\s+captured:/i.test(trimmed) ||
    /^File:\s+/i.test(trimmed) ||
    /^Packets\s+received\/dropped/i.test(trimmed)
  );
}

/** Appends incoming packets while capping memory to `limit` latest items. */
export function appendToRingBuffer<T>(
  existing: T[],
  incoming: T[],
  limit: number
): { items: T[]; trimmed: boolean } {
  if (incoming.length === 0) return { items: existing, trimmed: false };
  const safeLimit = Math.max(1, limit);
  const combinedLength = existing.length + incoming.length;
  if (combinedLength <= safeLimit) {
    return { items: existing.concat(incoming), trimmed: false };
  }
  if (incoming.length >= safeLimit) {
    return { items: incoming.slice(incoming.length - safeLimit), trimmed: true };
  }
  const dropCount = combinedLength - safeLimit;
  return {
    items: existing.slice(dropCount).concat(incoming),
    trimmed: true
  };
}

/** Fast client-side quick filter across protocol, addresses, MAC, packet no., and info. */
export function matchesPacketFilter(packet: CapturedPacketSummary, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;
  const terms = query.split(/\s+/).filter(Boolean);
  for (const term of terms) {
    const matched =
      packet.protocol.toLowerCase().includes(term) ||
      packet.source.toLowerCase().includes(term) ||
      packet.destination.toLowerCase().includes(term) ||
      packet.info.toLowerCase().includes(term) ||
      String(packet.no) === term ||
      (packet.srcMac ? packet.srcMac.toLowerCase().includes(term) : false) ||
      (packet.dstMac ? packet.dstMac.toLowerCase().includes(term) : false);
    if (!matched) return false;
  }
  return true;
}

export interface VirtualWindow {
  startIndex: number;
  endIndex: number;
  offsetY: number;
  totalHeight: number;
}

/** Pure fixed-height virtual table window math for 60fps scrolling with 100k+ rows. */
export function computeVirtualWindow(
  totalCount: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  overscan = 12
): VirtualWindow {
  const safeTotal = Math.max(0, totalCount);
  const safeRowHeight = Math.max(1, rowHeight);
  const safeScroll = Math.max(0, scrollTop);
  const safeViewport = Math.max(0, viewportHeight);

  if (safeTotal === 0) {
    return { startIndex: 0, endIndex: 0, offsetY: 0, totalHeight: 0 };
  }

  const rawStart = Math.floor(safeScroll / safeRowHeight);
  const visibleCount = Math.ceil(safeViewport / safeRowHeight) + 1;
  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(safeTotal, rawStart + visibleCount + overscan);

  return {
    startIndex,
    endIndex,
    offsetY: startIndex * safeRowHeight,
    totalHeight: safeTotal * safeRowHeight
  };
}
