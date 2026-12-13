import type {
  ExtractedHttpPacketRecord,
  ExtractedTlsHandshakeRecord,
  HttpHeaderEntry,
  HttpMethod,
  ResponseBodyFormat
} from './httpTypes';

export const VALID_HTTP_METHODS: readonly HttpMethod[] = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS'
];

const SENSITIVE_HEADER_PATTERN =
  /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|x-access-token)$/i;

/** Validates that a URL is well-formed `http:` or `https:` with no control chars. */
export function validateHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (/[\0\r\n]/.test(raw)) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeHttpMethod(raw: unknown): HttpMethod {
  const upper = String(raw ?? 'GET').toUpperCase();
  return VALID_HTTP_METHODS.includes(upper as HttpMethod) ? (upper as HttpMethod) : 'GET';
}

export function sanitizeProxyPort(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  if (raw < 1024 || raw > 65535) return null;
  return raw;
}

/** Sanitizes user-provided HTTP headers, stripping invalid header names/CR/LF. */
export function sanitizeHttpHeaders(headers: unknown): HttpHeaderEntry[] {
  if (!Array.isArray(headers)) return [];
  const cleaned: HttpHeaderEntry[] = [];
  for (const item of headers) {
    if (!item || typeof item !== 'object') continue;
    const rawName = String((item as { name?: unknown }).name ?? '').trim();
    const rawValue = String((item as { value?: unknown }).value ?? '').trim();
    if (!rawName || !/^[A-Za-z0-9-]+$/.test(rawName)) continue;
    if (/[\0\r\n]/.test(rawValue)) continue;
    cleaned.push({ name: rawName.slice(0, 80), value: rawValue.slice(0, 2048) });
    if (cleaned.length >= 40) break;
  }
  return cleaned;
}

/** Redacts secret header values before persisting API history to SQLite. */
export function redactSensitiveHeaders(headers: HttpHeaderEntry[]): HttpHeaderEntry[] {
  return headers.map((h) => ({
    name: h.name,
    value: SENSITIVE_HEADER_PATTERN.test(h.name) ? '[REDACTED]' : h.value
  }));
}

/** Detects response body format and pretty-prints valid JSON. */
export function formatResponseBody(
  rawBody: string,
  contentTypeHeader: string
): { formatted: string; format: ResponseBodyFormat } {
  if (!rawBody) {
    return { formatted: '', format: 'empty' };
  }
  const ct = contentTypeHeader.toLowerCase();
  const trimmed = rawBody.trim();

  if (ct.includes('json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return { formatted: JSON.stringify(parsed, null, 2), format: 'json' };
    } catch {
      // Fall through if not valid JSON.
    }
  }

  if (ct.includes('html') || /^<!doctype\s+html|^<html/i.test(trimmed)) {
    return { formatted: rawBody, format: 'html' };
  }

  if (ct.includes('xml') || (trimmed.startsWith('<?xml') || (trimmed.startsWith('<') && trimmed.endsWith('>')))) {
    return { formatted: rawBody, format: 'xml' };
  }

  return { formatted: rawBody, format: 'text' };
}

/** Builds a GraphQL JSON payload from query text and optional variables JSON string. */
export function buildGraphqlBody(
  query: string,
  variablesJson?: string
): { ok: true; body: string } | { ok: false; error: string } {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { ok: false, error: 'GraphQL query is empty.' };
  }
  let variables: unknown = undefined;
  const varsTrimmed = (variablesJson ?? '').trim();
  if (varsTrimmed) {
    try {
      variables = JSON.parse(varsTrimmed);
    } catch (err) {
      return {
        ok: false,
        error: `Invalid GraphQL variables JSON: ${err instanceof Error ? err.message : String(err)}`
      };
    }
  }
  return {
    ok: true,
    body: JSON.stringify(variables !== undefined ? { query: cleanQuery, variables } : { query: cleanQuery })
  };
}

function decodeTlsVersionHex(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return 'TLS';
  if (clean.includes('0x0304')) return 'TLS 1.3';
  if (clean.includes('0x0303')) return 'TLS 1.2';
  if (clean.includes('0x0302')) return 'TLS 1.1';
  if (clean.includes('0x0301')) return 'TLS 1.0';
  return clean;
}

/**
 * Parses tab-separated tshark fields extracted from a capture file:
 * frame.number | frame.time_relative | ip.src/ipv6.src | tcp.srcport |
 * ip.dst/ipv6.dst | tcp.dstport | http.request.method | http.host |
 * http.request.uri | http.response.code | http.content_type | http.time |
 * http.user_agent | tls.handshake.extensions_server_name |
 * tls.handshake.version | tls.handshake.extensions_alpn_str
 */
export function parseTsharkHttpTlsLines(stdout: string): {
  httpEntries: ExtractedHttpPacketRecord[];
  tlsEntries: ExtractedTlsHandshakeRecord[];
} {
  const httpEntries: ExtractedHttpPacketRecord[] = [];
  const tlsEntries: ExtractedTlsHandshakeRecord[] = [];

  for (const rawLine of stdout.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = rawLine.split('\t');
    if (cols.length < 16) continue;

    const frameNumber = Number.parseInt(cols[0], 10);
    if (!Number.isFinite(frameNumber) || frameNumber <= 0) continue;

    const timestamp = cols[1]?.trim() || '0.000';
    const srcIp = cols[2]?.trim() || '—';
    const srcPort = cols[3]?.trim() || '';
    const dstIp = cols[4]?.trim() || '—';
    const dstPort = cols[5]?.trim() || '';
    const source = srcPort ? `${srcIp}:${srcPort}` : srcIp;
    const destination = dstPort ? `${dstIp}:${dstPort}` : dstIp;

    const method = cols[6]?.trim() || '';
    const host = cols[7]?.trim() || '';
    const uri = cols[8]?.trim() || '';
    const statusRaw = cols[9]?.trim() || '';
    const contentType = cols[10]?.trim() || '';
    const httpTimeRaw = cols[11]?.trim() || '';
    const userAgent = cols[12]?.trim() || '';

    const sni = cols[13]?.trim() || '';
    const tlsVer = cols[14]?.trim() || '';
    const alpn = cols[15]?.trim() || '';

    if (method || statusRaw) {
      const statusNum = statusRaw ? Number.parseInt(statusRaw, 10) : null;
      const timeSec = httpTimeRaw ? Number.parseFloat(httpTimeRaw) : null;
      httpEntries.push({
        frameNumber,
        timestamp,
        source,
        destination,
        kind: method ? 'request' : 'response',
        method: method || 'HTTP',
        host,
        uri,
        statusCode: statusNum !== null && Number.isFinite(statusNum) ? statusNum : null,
        contentType,
        responseTimeMs:
          timeSec !== null && Number.isFinite(timeSec) ? Math.round(timeSec * 1000 * 10) / 10 : null,
        userAgent
      });
    }

    if (sni) {
      tlsEntries.push({
        frameNumber,
        timestamp,
        source,
        destination,
        sni,
        tlsVersion: decodeTlsVersionHex(tlsVer),
        alpn: alpn || '—'
      });
    }
  }

  return { httpEntries, tlsEntries };
}
