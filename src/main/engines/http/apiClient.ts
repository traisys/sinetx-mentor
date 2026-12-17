import http from 'node:http';
import https from 'node:https';
import type { TLSSocket } from 'node:tls';
import {
  buildGraphqlBody,
  formatResponseBody,
  sanitizeHttpHeaders,
  sanitizeHttpMethod,
  validateHttpUrl
} from '../../../shared/httpParsers';
import type {
  ApiRequestOptions,
  ApiResponseResult,
  HttpHeaderEntry,
  TlsConnectionMetadata
} from '../../../shared/httpTypes';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap

function extractTlsMetadata(socket: TLSSocket): TlsConnectionMetadata | null {
  try {
    const protocol = socket.getProtocol?.() || 'TLS';
    const cipherObj = socket.getCipher?.();
    const cipher = cipherObj?.name ? `${cipherObj.name}` : 'Unknown';
    const alpn =
      typeof socket.alpnProtocol === 'string' && socket.alpnProtocol ? socket.alpnProtocol : null;
    const cert = socket.getPeerCertificate?.(false);
    const subjectCn =
      cert && cert.subject && typeof cert.subject.CN === 'string' ? cert.subject.CN : '—';
    const issuerCn =
      cert && cert.issuer && typeof cert.issuer.CN === 'string' ? cert.issuer.CN : '—';
    const validFrom = cert?.valid_from ?? '';
    const validTo = cert?.valid_to ?? '';
    let daysRemaining: number | null = null;
    if (validTo) {
      const expMs = Date.parse(validTo);
      if (Number.isFinite(expMs)) {
        daysRemaining = Math.floor((expMs - Date.now()) / (1000 * 60 * 60 * 24));
      }
    }
    return {
      protocol,
      cipher,
      alpn,
      authorized: Boolean(socket.authorized),
      authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
      subjectCn,
      issuerCn,
      validFrom,
      validTo,
      daysRemaining
    };
  } catch {
    return null;
  }
}

export async function executeApiRequest(options: ApiRequestOptions): Promise<ApiResponseResult> {
  const executedAt = new Date().toISOString();
  const validUrl = validateHttpUrl(options.url);
  const method = options.graphqlMode ? 'POST' : sanitizeHttpMethod(options.method);

  if (!validUrl) {
    return {
      ok: false,
      requestMethod: method,
      requestUrl: String(options.url ?? ''),
      statusCode: null,
      statusMessage: '',
      headers: [],
      body: '',
      bodyFormat: 'empty',
      bodyBytes: 0,
      truncated: false,
      timing: { dnsMs: null, tcpConnectMs: null, tlsHandshakeMs: null, ttfbMs: null, totalMs: 0 },
      tls: null,
      error: 'Invalid HTTP or HTTPS URL.',
      executedAt
    };
  }

  const parsedUrl = new URL(validUrl);
  const cleanHeaders = sanitizeHttpHeaders(options.headers);
  const headerMap: Record<string, string> = {};
  for (const h of cleanHeaders) {
    headerMap[h.name] = h.value;
  }

  let bodyToSend = options.body ?? '';
  if (options.graphqlMode) {
    const gql = buildGraphqlBody(bodyToSend, options.graphqlVariables);
    if (!gql.ok) {
      return {
        ok: false,
        requestMethod: method,
        requestUrl: validUrl,
        statusCode: null,
        statusMessage: '',
        headers: [],
        body: '',
        bodyFormat: 'empty',
        bodyBytes: 0,
        truncated: false,
        timing: { dnsMs: null, tcpConnectMs: null, tlsHandshakeMs: null, ttfbMs: null, totalMs: 0 },
        tls: null,
        error: gql.error,
        executedAt
      };
    }
    bodyToSend = gql.body;
    if (!Object.keys(headerMap).some((k) => k.toLowerCase() === 'content-type')) {
      headerMap['Content-Type'] = 'application/json';
    }
  }

  const hasBody = method !== 'GET' && method !== 'HEAD' && bodyToSend.length > 0;
  const bodyBuffer = hasBody ? Buffer.from(bodyToSend, 'utf8') : null;
  if (bodyBuffer && !Object.keys(headerMap).some((k) => k.toLowerCase() === 'content-length')) {
    headerMap['Content-Length'] = String(bodyBuffer.byteLength);
  }
  if (!Object.keys(headerMap).some((k) => k.toLowerCase() === 'user-agent')) {
    headerMap['User-Agent'] = 'Mentorium-API-Analyzer/1.7';
  }

  const timeoutMs = Math.max(1000, Math.min(30000, Math.round(options.timeoutMs ?? 10000)));
  const isHttps = parsedUrl.protocol === 'https:';
  const transport = isHttps ? https : http;

  return new Promise<ApiResponseResult>((resolve) => {
    const startedAt = performance.now();
    let dnsAt: number | null = null;
    let connectAt: number | null = null;
    let tlsAt: number | null = null;
    let ttfbAt: number | null = null;
    let tlsMeta: TlsConnectionMetadata | null = null;
    let settled = false;

    const finish = (result: ApiResponseResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const req = transport.request(
      parsedUrl,
      {
        method,
        headers: headerMap,
        timeout: timeoutMs,
        rejectUnauthorized: true
      },
      (res) => {
        ttfbAt = performance.now();
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let truncated = false;

        res.on('data', (chunk: Buffer) => {
          totalBytes += chunk.byteLength;
          if (totalBytes <= MAX_RESPONSE_BYTES) {
            chunks.push(chunk);
          } else if (!truncated) {
            const remaining = MAX_RESPONSE_BYTES - (totalBytes - chunk.byteLength);
            if (remaining > 0) {
              chunks.push(chunk.subarray(0, remaining));
            }
            truncated = true;
          }
        });

        res.on('end', () => {
          const endAt = performance.now();
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const respHeaders: HttpHeaderEntry[] = [];
          for (const [k, v] of Object.entries(res.headers)) {
            if (Array.isArray(v)) {
              respHeaders.push({ name: k, value: v.join(', ') });
            } else if (v !== undefined) {
              respHeaders.push({ name: k, value: String(v) });
            }
          }
          const ct = String(res.headers['content-type'] ?? '');
          const { formatted, format } = formatResponseBody(rawBody, ct);

          const dnsMs = dnsAt !== null ? Math.max(0, Math.round(dnsAt - startedAt)) : null;
          const tcpConnectMs =
            connectAt !== null
              ? Math.max(0, Math.round(connectAt - (dnsAt ?? startedAt)))
              : null;
          const tlsHandshakeMs =
            tlsAt !== null && connectAt !== null ? Math.max(0, Math.round(tlsAt - connectAt)) : null;
          const ttfbMs = ttfbAt !== null ? Math.max(0, Math.round(ttfbAt - startedAt)) : null;
          const totalMs = Math.max(0, Math.round(endAt - startedAt));

          finish({
            ok: true,
            requestMethod: method,
            requestUrl: validUrl,
            statusCode: res.statusCode ?? null,
            statusMessage: res.statusMessage ?? '',
            headers: respHeaders,
            body: formatted,
            bodyFormat: format,
            bodyBytes: totalBytes,
            truncated,
            timing: { dnsMs, tcpConnectMs, tlsHandshakeMs, ttfbMs, totalMs },
            tls: tlsMeta,
            executedAt
          });
        });

        res.on('error', (err) => {
          finish({
            ok: false,
            requestMethod: method,
            requestUrl: validUrl,
            statusCode: res.statusCode ?? null,
            statusMessage: res.statusMessage ?? '',
            headers: [],
            body: '',
            bodyFormat: 'empty',
            bodyBytes: 0,
            truncated: false,
            timing: {
              dnsMs: null,
              tcpConnectMs: null,
              tlsHandshakeMs: null,
              ttfbMs: null,
              totalMs: Math.round(performance.now() - startedAt)
            },
            tls: tlsMeta,
            error: err.message,
            executedAt
          });
        });
      }
    );

    req.on('socket', (socket) => {
      socket.on('lookup', () => {
        dnsAt = performance.now();
      });
      socket.on('connect', () => {
        connectAt = performance.now();
      });
      if (isHttps) {
        socket.on('secureConnect', () => {
          tlsAt = performance.now();
          tlsMeta = extractTlsMetadata(socket as TLSSocket);
        });
      }
    });

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs} ms.`));
    });

    req.on('error', (err) => {
      finish({
        ok: false,
        requestMethod: method,
        requestUrl: validUrl,
        statusCode: null,
        statusMessage: '',
        headers: [],
        body: '',
        bodyFormat: 'empty',
        bodyBytes: 0,
        truncated: false,
        timing: {
          dnsMs: dnsAt !== null ? Math.round(dnsAt - startedAt) : null,
          tcpConnectMs:
            connectAt !== null ? Math.round(connectAt - (dnsAt ?? startedAt)) : null,
          tlsHandshakeMs:
            tlsAt !== null && connectAt !== null ? Math.round(tlsAt - connectAt) : null,
          ttfbMs: null,
          totalMs: Math.round(performance.now() - startedAt)
        },
        tls: tlsMeta,
        error: err.message,
        executedAt
      });
    });

    if (bodyBuffer) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}
