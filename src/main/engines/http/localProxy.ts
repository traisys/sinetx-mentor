import http from 'node:http';
import net from 'node:net';
import type { HttpHeaderEntry, LocalProxyEntry, LocalProxyStatus } from '../../../shared/httpTypes';

const MAX_PROXY_ENTRIES = 200;
const MAX_PREVIEW_BYTES = 4096;

function normalizeHeaders(raw: http.IncomingHttpHeaders): HttpHeaderEntry[] {
  const out: HttpHeaderEntry[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v)) out.push({ name: k, value: v.join(', ') });
    else if (v !== undefined) out.push({ name: k, value: String(v) });
  }
  return out;
}

/**
 * Explicit-consent local loopback forward proxy (`127.0.0.1` ONLY).
 * Never alters Windows system proxy settings and never installs any root CA.
 * Captures HTTP requests/responses and HTTPS `CONNECT` tunnel metadata.
 */
export class LocalHttpProxyServer {
  private server: http.Server | null = null;
  private activeSockets = new Set<net.Socket>();
  private port: number | null = null;
  private startedAt: string | null = null;
  private totalRequests = 0;
  private entries: LocalProxyEntry[] = [];
  private lastError: string | null = null;
  private seq = 0;

  private readonly onLog?: (msg: string) => void;

  constructor(options?: { onLog?: (msg: string) => void }) {
    this.onLog = options?.onLog;
  }

  private pushEntry(entry: LocalProxyEntry): void {
    this.totalRequests += 1;
    this.entries.unshift(entry);
    if (this.entries.length > MAX_PROXY_ENTRIES) {
      this.entries.length = MAX_PROXY_ENTRIES;
    }
  }

  getStatus(): LocalProxyStatus {
    return {
      running: Boolean(this.server && this.server.listening),
      host: '127.0.0.1',
      port: this.port,
      startedAt: this.startedAt,
      totalRequests: this.totalRequests,
      entries: this.entries.slice(),
      lastError: this.lastError
    };
  }

  clearEntries(): LocalProxyStatus {
    this.entries = [];
    return this.getStatus();
  }

  async start(requestedPort = 8888): Promise<LocalProxyStatus> {
    if (this.server && this.server.listening) {
      return this.getStatus();
    }
    this.lastError = null;

    const server = http.createServer((clientReq, clientRes) => {
      this.handleHttpRequest(clientReq, clientRes);
    });

    server.on('connection', (socket) => {
      this.activeSockets.add(socket);
      socket.on('close', () => this.activeSockets.delete(socket));
    });

    server.on('connect', (req, clientSocket, head) => {
      this.handleConnectTunnel(req, clientSocket as net.Socket, head);
    });

    await new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => {
        server.removeListener('listening', onListening);
        this.lastError = err.message;
        reject(err);
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        this.port = addr && typeof addr === 'object' ? addr.port : requestedPort;
        this.startedAt = new Date().toISOString();
        this.server = server;
        this.onLog?.(`Local loopback proxy started on 127.0.0.1:${this.port}`);
        resolve();
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(requestedPort, '127.0.0.1');
    });

    return this.getStatus();
  }

  private handleHttpRequest(clientReq: http.IncomingMessage, clientRes: http.ServerResponse): void {
    const started = performance.now();
    const rawUrl = clientReq.url ?? '/';
    const hostHeader = clientReq.headers.host ?? '';
    let targetUrl: URL;
    try {
      targetUrl = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
        ? new URL(rawUrl)
        : new URL(rawUrl, `http://${hostHeader || 'localhost'}`);
    } catch {
      clientRes.writeHead(400, { 'Content-Type': 'text/plain' });
      clientRes.end('Mentorium Proxy: Invalid request URL.');
      return;
    }

    if (targetUrl.protocol !== 'http:') {
      clientRes.writeHead(400, { 'Content-Type': 'text/plain' });
      clientRes.end('Mentorium Proxy: Use CONNECT for HTTPS targets.');
      return;
    }

    let requestBytes = 0;
    const reqChunks: Buffer[] = [];
    clientReq.on('data', (chunk: Buffer) => {
      requestBytes += chunk.byteLength;
      reqChunks.push(chunk);
    });

    clientReq.on('end', () => {
      const forwardHeaders = { ...clientReq.headers };
      delete forwardHeaders['proxy-connection'];

      const proxyReq = http.request(
        {
          hostname: targetUrl.hostname,
          port: targetUrl.port ? Number(targetUrl.port) : 80,
          path: `${targetUrl.pathname}${targetUrl.search}`,
          method: clientReq.method ?? 'GET',
          headers: forwardHeaders,
          timeout: 10000
        },
        (proxyRes) => {
          const previewChunks: Buffer[] = [];
          let responseBytes = 0;

          clientRes.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
          proxyRes.on('data', (chunk: Buffer) => {
            responseBytes += chunk.byteLength;
            if (responseBytes <= MAX_PREVIEW_BYTES) {
              previewChunks.push(chunk);
            }
            clientRes.write(chunk);
          });
          proxyRes.on('end', () => {
            clientRes.end();
            this.seq += 1;
            this.pushEntry({
              id: `px-${Date.now()}-${this.seq}`,
              timestamp: new Date().toISOString(),
              kind: 'http',
              method: clientReq.method ?? 'GET',
              host: targetUrl.host,
              url: targetUrl.toString(),
              statusCode: proxyRes.statusCode ?? null,
              durationMs: Math.max(0, Math.round(performance.now() - started)),
              requestBytes,
              responseBytes,
              requestHeaders: normalizeHeaders(clientReq.headers),
              responseHeaders: normalizeHeaders(proxyRes.headers),
              responsePreview: Buffer.concat(previewChunks).toString('utf8')
            });
          });
        }
      );

      proxyReq.on('error', (err) => {
        if (!clientRes.headersSent) {
          clientRes.writeHead(502, { 'Content-Type': 'text/plain' });
        }
        clientRes.end(`Mentorium Proxy Error: ${err.message}`);
        this.seq += 1;
        this.pushEntry({
          id: `px-${Date.now()}-${this.seq}`,
          timestamp: new Date().toISOString(),
          kind: 'http',
          method: clientReq.method ?? 'GET',
          host: targetUrl.host,
          url: targetUrl.toString(),
          statusCode: 502,
          durationMs: Math.max(0, Math.round(performance.now() - started)),
          requestBytes,
          responseBytes: 0,
          requestHeaders: normalizeHeaders(clientReq.headers),
          responseHeaders: [],
          responsePreview: err.message
        });
      });

      if (reqChunks.length > 0) {
        proxyReq.write(Buffer.concat(reqChunks));
      }
      proxyReq.end();
    });
  }

  private handleConnectTunnel(
    req: http.IncomingMessage,
    clientSocket: net.Socket,
    head: Buffer
  ): void {
    const started = performance.now();
    const target = req.url ?? '';
    const lastColon = target.lastIndexOf(':');
    const host = lastColon > 0 ? target.slice(0, lastColon) : target;
    const port = lastColon > 0 ? Number.parseInt(target.slice(lastColon + 1), 10) : 443;

    if (!host || !Number.isFinite(port) || port <= 0 || port > 65535) {
      clientSocket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      clientSocket.destroy();
      return;
    }

    let bytesIn = 0;
    let bytesOut = head.byteLength;
    let logged = false;

    const recordTunnel = (statusCode: number, note = '') => {
      if (logged) return;
      logged = true;
      this.seq += 1;
      this.pushEntry({
        id: `px-${Date.now()}-${this.seq}`,
        timestamp: new Date().toISOString(),
        kind: 'connect',
        method: 'CONNECT',
        host: `${host}:${port}`,
        url: `https://${host}:${port}`,
        statusCode,
        durationMs: Math.max(0, Math.round(performance.now() - started)),
        requestBytes: bytesOut,
        responseBytes: bytesIn,
        requestHeaders: normalizeHeaders(req.headers),
        responseHeaders: [],
        responsePreview: note || 'Encrypted TLS tunnel (passthrough — no MITM interception).'
      });
    };

    const serverSocket = net.connect(port, host, () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) serverSocket.write(head);
      serverSocket.on('data', (chunk) => {
        bytesIn += chunk.byteLength;
      });
      clientSocket.on('data', (chunk) => {
        bytesOut += chunk.byteLength;
      });
      serverSocket.pipe(clientSocket);
      clientSocket.pipe(serverSocket);
    });

    this.activeSockets.add(serverSocket);
    serverSocket.on('close', () => {
      this.activeSockets.delete(serverSocket);
      recordTunnel(200);
    });
    serverSocket.on('error', (err) => {
      recordTunnel(502, err.message);
      clientSocket.destroy();
    });
    clientSocket.on('error', () => {
      serverSocket.destroy();
    });
  }

  async stop(): Promise<LocalProxyStatus> {
    const srv = this.server;
    this.server = null;
    this.port = null;
    this.startedAt = null;
    for (const sock of this.activeSockets) {
      try {
        sock.destroy();
      } catch {
        // ignore
      }
    }
    this.activeSockets.clear();
    if (srv) {
      await new Promise<void>((resolve) => {
        srv.close(() => resolve());
      });
      this.onLog?.('Local loopback proxy stopped.');
    }
    return this.getStatus();
  }

  shutdownSync(): void {
    for (const sock of this.activeSockets) {
      try {
        sock.destroy();
      } catch {
        // ignore
      }
    }
    this.activeSockets.clear();
    try {
      this.server?.close();
    } catch {
      // ignore
    }
    this.server = null;
    this.port = null;
    this.startedAt = null;
  }
}
