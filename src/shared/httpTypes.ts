/**
 * Shared types for SiNETx Stage 6b (v0.8.0): HTTP & API Analyzer.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface HttpHeaderEntry {
  name: string;
  value: string;
}

export interface ApiRequestOptions {
  method: HttpMethod;
  url: string;
  headers: HttpHeaderEntry[];
  body?: string;
  timeoutMs?: number;
  graphqlMode?: boolean;
  graphqlVariables?: string;
}

export interface HttpTimingBreakdown {
  dnsMs: number | null;
  tcpConnectMs: number | null;
  tlsHandshakeMs: number | null;
  ttfbMs: number | null;
  totalMs: number;
}

export interface TlsConnectionMetadata {
  protocol: string;
  cipher: string;
  alpn: string | null;
  authorized: boolean;
  authorizationError: string | null;
  subjectCn: string;
  issuerCn: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number | null;
}

export type ResponseBodyFormat = 'json' | 'xml' | 'html' | 'text' | 'empty';

export interface ApiResponseResult {
  ok: boolean;
  requestMethod: HttpMethod;
  requestUrl: string;
  statusCode: number | null;
  statusMessage: string;
  headers: HttpHeaderEntry[];
  body: string;
  bodyFormat: ResponseBodyFormat;
  bodyBytes: number;
  truncated: boolean;
  timing: HttpTimingBreakdown;
  tls: TlsConnectionMetadata | null;
  error?: string;
  executedAt: string;
}

export interface ApiHistoryRecord {
  id: number;
  executedAt: string;
  method: HttpMethod;
  url: string;
  requestHeaders: HttpHeaderEntry[];
  requestBodyPreview: string;
  statusCode: number | null;
  totalMs: number;
  bodyBytes: number;
  tlsProtocol: string;
  error: string;
}

export interface ExtractedHttpPacketRecord {
  frameNumber: number;
  timestamp: string;
  source: string;
  destination: string;
  kind: 'request' | 'response';
  method: string;
  host: string;
  uri: string;
  statusCode: number | null;
  contentType: string;
  responseTimeMs: number | null;
  userAgent: string;
}

export interface ExtractedTlsHandshakeRecord {
  frameNumber: number;
  timestamp: string;
  source: string;
  destination: string;
  sni: string;
  tlsVersion: string;
  alpn: string;
}

export interface PcapHttpExtractionResult {
  ok: boolean;
  sourceFile: string | null;
  httpEntries: ExtractedHttpPacketRecord[];
  tlsEntries: ExtractedTlsHandshakeRecord[];
  error?: string;
}

export interface LocalProxyEntry {
  id: string;
  timestamp: string;
  kind: 'http' | 'connect';
  method: string;
  host: string;
  url: string;
  statusCode: number | null;
  durationMs: number;
  requestBytes: number;
  responseBytes: number;
  requestHeaders: HttpHeaderEntry[];
  responseHeaders: HttpHeaderEntry[];
  responsePreview: string;
}

export interface LocalProxyStatus {
  running: boolean;
  host: string;
  port: number | null;
  startedAt: string | null;
  totalRequests: number;
  entries: LocalProxyEntry[];
  lastError: string | null;
}
