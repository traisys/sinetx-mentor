import type { PacketDetailNode } from './captureTypes';

/**
 * Validates a Wireshark display filter expression (`-Y`).
 * Empty string clears the display filter. Rejects NUL/CR/LF and excessive length.
 */
export function validateDisplayFilter(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/[\0\r\n]/.test(value)) return null;
  const trimmed = value.trim();
  if (trimmed.length > 512) return null;
  return trimmed;
}

/** Validates a positive 1-based packet frame number. */
export function validateFrameNumber(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0 || num > 100_000_000) return null;
  return num;
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseTagAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([A-Za-z_][\w:.-]*)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    attrs[match[1]] = decodeXmlEntities(match[2]);
  }
  return attrs;
}

/**
 * Lightweight, zero-dependency Wireshark PDML (`tshark -T pdml`) parser.
 * Builds a nested tree of protocol layers and fields while skipping hidden
 * (`hide="yes"`) helper nodes and the synthetic `geninfo` pseudo-layer.
 */
export function parseTsharkPdml(xml: string): PacketDetailNode[] {
  if (!xml || !xml.includes('<proto')) return [];

  const layers: PacketDetailNode[] = [];
  const stack: Array<{ node: PacketDetailNode | null; tag: 'proto' | 'field'; skip: boolean }> = [];
  let seq = 0;

  const tagRegex = /<(\/?)(proto|field)(\s[^>]*?)?(\/?)>/g;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(xml)) !== null) {
    const isClosing = match[1] === '/';
    const tag = match[2] as 'proto' | 'field';
    const rawAttrs = match[3] ?? '';
    const isSelfClosing = match[4] === '/';

    if (isClosing) {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].tag === tag) {
          stack.splice(i, stack.length - i);
          break;
        }
      }
      continue;
    }

    const attrs = parseTagAttributes(rawAttrs);
    const parentSkipped = stack.some((entry) => entry.skip);
    const name = attrs.name ?? '';
    const isHidden = attrs.hide === 'yes' || (tag === 'proto' && name === 'geninfo');
    const skip = parentSkipped || isHidden;

    let node: PacketDetailNode | null = null;
    if (!skip) {
      seq += 1;
      const show = attrs.show ?? '';
      const showname = attrs.showname ?? '';
      const label = showname || (name && show ? `${name}: ${show}` : name || show || '(unnamed)');
      const pos = Number.parseInt(attrs.pos ?? '0', 10);
      const size = Number.parseInt(attrs.size ?? '0', 10);

      node = {
        id: `${tag}-${seq}`,
        name,
        label,
        value: show,
        pos: Number.isFinite(pos) && pos >= 0 ? pos : 0,
        size: Number.isFinite(size) && size >= 0 ? size : 0,
        children: []
      };

      const parentEntry = stack.length > 0 ? stack[stack.length - 1] : null;
      if (parentEntry?.node) {
        parentEntry.node.children.push(node);
      } else if (tag === 'proto') {
        layers.push(node);
      }
    }

    if (!isSelfClosing) {
      stack.push({ node, tag, skip });
    }
  }

  return layers;
}

/**
 * Parses `tshark -x -q` hex dump output for the primary frame bytes:
 *   0000  90 5c 44 98 98 2f 04 92 26 cd 56 7f 86 dd 60 06   .\D../..&.V...`.
 */
export function parseTsharkHexDump(stdout: string): number[] {
  const bytes: number[] = [];
  const lines = stdout.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      // Stop after the primary Frame byte block (ignore secondary reassembled tabs).
      if (bytes.length > 0) break;
      continue;
    }

    const match = /^([0-9a-fA-F]{4,8})\s+((?:[0-9a-fA-F]{2}\s+){1,16})/.exec(rawLine);
    if (!match) {
      if (bytes.length > 0) break;
      continue;
    }

    const offset = Number.parseInt(match[1], 16);
    // Secondary byte tabs restart at offset 0000.
    if (offset === 0 && bytes.length > 0) break;

    const hexPart = match[2].trim().split(/\s+/);
    for (const token of hexPart) {
      if (/^[0-9a-fA-F]{2}$/.test(token)) {
        bytes.push(Number.parseInt(token, 16));
      }
    }
  }

  return bytes;
}

export interface HexDumpByteCell {
  index: number;
  hex: string;
  ascii: string;
}

export interface HexDumpRow {
  offsetHex: string;
  cells: HexDumpByteCell[];
}

/** Formats raw packet bytes into standard 16-byte-per-row Wireshark HEX + ASCII rows. */
export function formatHexDumpRows(bytes: number[]): HexDumpRow[] {
  const rows: HexDumpRow[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const cells: HexDumpByteCell[] = [];
    const end = Math.min(bytes.length, offset + 16);
    for (let i = offset; i < end; i += 1) {
      const byte = bytes[i] & 0xff;
      cells.push({
        index: i,
        hex: byte.toString(16).padStart(2, '0'),
        ascii: byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : '.'
      });
    }
    rows.push({
      offsetHex: offset.toString(16).padStart(4, '0'),
      cells
    });
  }
  return rows;
}
