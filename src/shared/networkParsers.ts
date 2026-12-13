import type {
  ArpTableEntry,
  PingSample,
  TracerouteHop
} from './networkTypes';

export const MAX_PORT_CHECK_COUNT = 64;

// Standard IBM866 / Windows Russian OEM code page table for bytes 0x80..0xFF.
const CP866_HIGH_TABLE =
  'АБВГДЕЖЗИЙКЛМНОП' + // 80-8F
  'РСТУФХЦЧШЩЪЫЬЭЮЯ' + // 90-9F
  'абвгдежзийклмноп' + // A0-AF
  '░▒▓│┤╡╢╖╕╣║╗╝╜╛┐' + // B0-BF
  '└┴┬├─┼╞╟╚╔╩╦╠═╬╧' + // C0-CF
  '╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀' + // D0-DF
  'рстуфхцчшщъыьэюя' + // E0-EF
  'ЁёЄєЇїЎў°∙·√№¤■\u00a0'; // F0-FF

/**
 * Decodes stdout bytes from native Windows console utilities (`ping.exe`,
 * `tracert.exe`, `arp.exe`, `netstat.exe`). When launched from a GUI Electron
 * process on Russian Windows, these tools emit OEM CP866 rather than UTF-8.
 * Pure ASCII and valid UTF-8 pass through untouched; non-UTF-8 bytes decode via CP866.
 */
export function decodeWindowsConsoleOutput(data: Uint8Array): string {
  let hasHighByte = false;
  for (let i = 0; i < data.length; i += 1) {
    if (data[i] >= 0x80) {
      hasHighByte = true;
      break;
    }
  }
  if (!hasHighByte) {
    return Buffer.from(data).toString('ascii');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    let out = '';
    for (let i = 0; i < data.length; i += 1) {
      const b = data[i];
      out += b < 0x80 ? String.fromCharCode(b) : CP866_HIGH_TABLE[b - 0x80];
    }
    return out;
  }
}

const WELL_KNOWN_PORTS: Record<number, string> = {
  20: 'FTP-Data',
  21: 'FTP',
  22: 'SSH',
  23: 'Telnet',
  25: 'SMTP',
  53: 'DNS',
  67: 'DHCP',
  80: 'HTTP',
  110: 'POP3',
  123: 'NTP',
  135: 'RPC',
  139: 'NetBIOS',
  143: 'IMAP',
  161: 'SNMP',
  389: 'LDAP',
  443: 'HTTPS',
  445: 'SMB',
  465: 'SMTPS',
  587: 'Submission',
  636: 'LDAPS',
  993: 'IMAPS',
  995: 'POP3S',
  1433: 'MSSQL',
  1521: 'Oracle',
  3306: 'MySQL',
  3389: 'RDP',
  5432: 'PostgreSQL',
  5900: 'VNC',
  5985: 'WinRM',
  6379: 'Redis',
  8080: 'HTTP-Alt',
  8443: 'HTTPS-Alt',
  9090: 'Prometheus',
  11434: 'Ollama',
  27017: 'MongoDB'
};

export function lookupWellKnownService(port: number): string {
  return WELL_KNOWN_PORTS[port] ?? '—';
}

/**
 * Validates a target hostname, IPv4, or IPv6 address before passing to
 * `ping.exe`, `tracert.exe`, DNS, or TCP sockets. Rejects flags, whitespace,
 * and shell metacharacters.
 */
export function validateHostOrIp(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/[\0\r\n]/.test(value)) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 253) return null;
  if (trimmed.startsWith('-')) return null;
  // Allow RFC hostname chars, IPv4 dots, and IPv6 colons.
  if (!/^[A-Za-z0-9._:-]+$/.test(trimmed)) return null;
  return trimmed;
}

export function isIpLiteral(value: string): boolean {
  const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
  const ipv6 = /^[0-9a-fA-F:]+:[0-9a-fA-F:]+$/;
  return ipv4.test(value) || ipv6.test(value);
}

/**
 * Parses a port specification such as "80, 443, 8000-8005" into a sorted unique
 * array of valid TCP ports (1..65535), capped at `MAX_PORT_CHECK_COUNT`.
 */
export function parsePortSpec(spec: unknown): { ok: true; ports: number[] } | { ok: false; error: string } {
  if (typeof spec !== 'string') {
    return { ok: false, error: 'Port specification must be a string.' };
  }
  const trimmed = spec.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter at least one TCP port (e.g. 80, 443, 3389).' };
  }

  const portSet = new Set<number>();
  const parts = trimmed.split(/[\s,;]+/).filter(Boolean);

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const p = Number.parseInt(part, 10);
      if (p < 1 || p > 65535) {
        return { ok: false, error: `Port out of range (1–65535): ${part}` };
      }
      portSet.add(p);
    } else if (/^(\d+)-(\d+)$/.test(part)) {
      const [startRaw, endRaw] = part.split('-');
      const start = Number.parseInt(startRaw, 10);
      const end = Number.parseInt(endRaw, 10);
      if (start < 1 || end > 65535 || start > end) {
        return { ok: false, error: `Invalid port range: ${part}` };
      }
      if (end - start + 1 > MAX_PORT_CHECK_COUNT) {
        return {
          ok: false,
          error: `Port range ${part} exceeds the maximum of ${MAX_PORT_CHECK_COUNT} ports per check.`
        };
      }
      for (let p = start; p <= end; p += 1) {
        portSet.add(p);
      }
    } else {
      return { ok: false, error: `Invalid port token: ${part}` };
    }

    if (portSet.size > MAX_PORT_CHECK_COUNT) {
      return {
        ok: false,
        error: `Too many ports (maximum ${MAX_PORT_CHECK_COUNT} per check).`
      };
    }
  }

  if (portSet.size === 0) {
    return { ok: false, error: 'No valid ports specified.' };
  }

  return { ok: true, ports: Array.from(portSet).sort((a, b) => a - b) };
}

/** Parses `netstat -e` output (English & Russian Windows) into cumulative byte/error counters. */
export function parseNetstatE(stdout: string): {
  rxBytes: number;
  txBytes: number;
  discards: number;
  errors: number;
} {
  let rxBytes = 0;
  let txBytes = 0;
  let discards = 0;
  let errors = 0;

  const numericRows: Array<{ label: string; a: number; b: number }> = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const match = /^\s*(.+?)\s+(\d+)\s+(\d+)\s*$/.exec(rawLine);
    if (!match) continue;
    numericRows.push({
      label: match[1].trim().toLowerCase(),
      a: Number.parseInt(match[2], 10),
      b: Number.parseInt(match[3], 10)
    });
  }

  if (numericRows.length > 0) {
    const bytesRow =
      numericRows.find((r) => r.label.includes('byte') || r.label.includes('байт')) ??
      numericRows[0];
    rxBytes = bytesRow.a;
    txBytes = bytesRow.b;
  }

  const discardsRow = numericRows.find(
    (r) => r.label.includes('discard') || r.label.includes('отброш')
  );
  if (discardsRow) discards = discardsRow.a + discardsRow.b;

  const errorsRow = numericRows.find(
    (r) => r.label.includes('error') || r.label.includes('ошиб')
  );
  if (errorsRow) errors = errorsRow.a + errorsRow.b;

  return { rxBytes, txBytes, discards, errors };
}

/** Parses `netstat -n -p tcp` output into connection state counts. */
export function parseNetstatTcpCounts(stdout: string): {
  total: number;
  established: number;
  listening: number;
} {
  let total = 0;
  let established = 0;
  let listening = 0;

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('TCP')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 4) continue;
    total += 1;
    const state = parts[parts.length - 1].toUpperCase();
    if (state === 'ESTABLISHED') established += 1;
    else if (state === 'LISTENING') listening += 1;
  }

  return { total, established, listening };
}

/** Parses Windows `arp -a` output (English & Russian locales). */
export function parseArpTable(stdout: string): ArpTableEntry[] {
  const entries: ArpTableEntry[] = [];
  let currentIface = '';

  for (const rawLine of stdout.split(/\r?\n/)) {
    const ifaceMatch = /(?:Interface|Интерфейс):\s*([0-9.]+)/i.exec(rawLine);
    if (ifaceMatch) {
      currentIface = ifaceMatch[1];
      continue;
    }

    const rowMatch =
      /^\s*((?:\d{1,3}\.){3}\d{1,3})\s+([0-9a-fA-F]{2}(?:-[0-9a-fA-F]{2}){5})\s+(\S+)/.exec(
        rawLine
      );
    if (!rowMatch) continue;

    const rawType = rowMatch[3].toLowerCase();
    const type =
      rawType.includes('dyn') || rawType.includes('динам')
        ? 'Dynamic'
        : rawType.includes('stat') || rawType.includes('стат')
          ? 'Static'
          : rowMatch[3];

    entries.push({
      interfaceIp: currentIface,
      ipAddress: rowMatch[1],
      macAddress: rowMatch[2].replace(/-/g, ':').toLowerCase(),
      type
    });
  }

  return entries;
}

/**
 * Parses a single reply/timeout line from Windows `ping.exe` (both EN and RU locales).
 */
export function parsePingLine(line: string, seq: number, targetHost: string): PingSample | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const timestamp = new Date().toISOString();

  // Timeout (EN / RU)
  if (/Request timed out/i.test(trimmed) || /Превышен интервал ожидания/i.test(trimmed)) {
    return {
      seq,
      timestamp,
      host: targetHost,
      ip: null,
      bytes: null,
      rttMs: null,
      ttl: null,
      status: 'timeout',
      rawLine: trimmed
    };
  }

  // Destination unreachable / general failure
  if (
    /Destination (?:host|net) unreachable/i.test(trimmed) ||
    /Заданный узел недоступен/i.test(trimmed) ||
    /General failure/i.test(trimmed) ||
    /Общий сбой/i.test(trimmed)
  ) {
    return {
      seq,
      timestamp,
      host: targetHost,
      ip: null,
      bytes: null,
      rttMs: null,
      ttl: null,
      status: 'unreachable',
      rawLine: trimmed
    };
  }

  // Reply line (EN: "Reply from 1.1.1.1: bytes=32 time=12ms TTL=56" or RU: "Ответ от 1.1.1.1: число байт=32 время=12мс TTL=56")
  const replyMatch = /(?:Reply from|Ответ от)\s+([0-9a-fA-F.:]+):/i.exec(trimmed);
  if (!replyMatch) return null;

  const ip = replyMatch[1];
  const bytesMatch = /(?:bytes|байт)=(\d+)/i.exec(trimmed);
  const timeMatch = /(?:time|время)\s*([<=])\s*(\d+)\s*(?:ms|мс)/i.exec(trimmed);
  const ttlMatch = /TTL=(\d+)/i.exec(trimmed);

  let rttMs: number | null = null;
  if (timeMatch) {
    const op = timeMatch[1];
    const num = Number.parseInt(timeMatch[2], 10);
    rttMs = op === '<' && num === 1 ? 0.5 : num;
  }

  return {
    seq,
    timestamp,
    host: targetHost,
    ip,
    bytes: bytesMatch ? Number.parseInt(bytesMatch[1], 10) : null,
    rttMs,
    ttl: ttlMatch ? Number.parseInt(ttlMatch[1], 10) : null,
    status: 'reply',
    rawLine: trimmed
  };
}

function parseTracertRttToken(token: string): number | null {
  const clean = token.trim();
  if (!clean || clean === '*') return null;
  const m = /^([<])?\s*(\d+)\s*(?:ms|мс)$/i.exec(clean);
  if (!m) return null;
  const num = Number.parseInt(m[2], 10);
  return m[1] === '<' && num === 1 ? 0.5 : num;
}

/**
 * Parses one hop line from Windows `tracert.exe` (both EN and RU locales):
 *   1    <1 ms    <1 ms    <1 ms  192.168.0.1
 *   2     *        *        *     Request timed out.
 */
export function parseTracertHopLine(line: string): TracerouteHop | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const hopRegex =
    /^(\d{1,2})\s+((?:<?\d+\s*(?:ms|мс))|\*)\s+((?:<?\d+\s*(?:ms|мс))|\*)\s+((?:<?\d+\s*(?:ms|мс))|\*)\s+(.+)$/i;
  const match = hopRegex.exec(trimmed);
  if (!match) return null;

  const hop = Number.parseInt(match[1], 10);
  const rtt1Ms = parseTracertRttToken(match[2]);
  const rtt2Ms = parseTracertRttToken(match[3]);
  const rtt3Ms = parseTracertRttToken(match[4]);
  const address = match[5].trim();
  const timedOut =
    (rtt1Ms === null && rtt2Ms === null && rtt3Ms === null) ||
    /Request timed out/i.test(address) ||
    /Превышен интервал ожидания/i.test(address);

  return {
    hop,
    rtt1Ms,
    rtt2Ms,
    rtt3Ms,
    address,
    timedOut,
    rawLine: trimmed
  };
}
