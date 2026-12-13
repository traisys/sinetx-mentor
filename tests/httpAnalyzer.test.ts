import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { LocalHttpProxyServer, executeApiRequest } from '../src/main/engines/http';
import {
  buildGraphqlBody,
  formatResponseBody,
  parseTsharkHttpTlsLines,
  redactSensitiveHeaders,
  sanitizeProxyPort,
  validateHttpUrl
} from '../src/shared/httpParsers';

describe('HTTP & API Analyzer parsers, client, SQLite history & loopback proxy (v0.8.0)', () => {
  it('validates HTTP/HTTPS URLs and rejects unsafe schemes or control chars', () => {
    expect(validateHttpUrl('https://api.example.com/v1/status')).toBe(
      'https://api.example.com/v1/status'
    );
    expect(validateHttpUrl('http://127.0.0.1:8080/health')).toBe('http://127.0.0.1:8080/health');
    expect(validateHttpUrl('file:///C:/Windows/win.ini')).toBeNull();
    expect(validateHttpUrl('javascript:alert(1)')).toBeNull();
    expect(validateHttpUrl('http://example.com\r\nX-Injected: 1')).toBeNull();

    expect(sanitizeProxyPort(8888)).toBe(8888);
    expect(sanitizeProxyPort(80)).toBeNull();
    expect(sanitizeProxyPort(70000)).toBeNull();
  });

  it('redacts sensitive headers, formats JSON/XML bodies, and builds GraphQL payloads', () => {
    const redacted = redactSensitiveHeaders([
      { name: 'Authorization', value: 'Bearer super-secret' },
      { name: 'Cookie', value: 'sid=abc' },
      { name: 'X-Api-Key', value: 'key-123' },
      { name: 'Accept', value: 'application/json' }
    ]);
    expect(redacted[0].value).toBe('[REDACTED]');
    expect(redacted[1].value).toBe('[REDACTED]');
    expect(redacted[2].value).toBe('[REDACTED]');
    expect(redacted[3].value).toBe('application/json');

    const jsonRes = formatResponseBody('{"a":1,"b":[2,3]}', 'application/json; charset=utf-8');
    expect(jsonRes.format).toBe('json');
    expect(jsonRes.formatted).toContain('\n  "a": 1');

    const xmlRes = formatResponseBody('<root><ok>true</ok></root>', 'application/xml');
    expect(xmlRes.format).toBe('xml');

    const gql = buildGraphqlBody('query { ping }', '{"id": 42}');
    expect(gql.ok).toBe(true);
    if (gql.ok) {
      expect(JSON.parse(gql.body)).toEqual({ query: 'query { ping }', variables: { id: 42 } });
    }
    expect(buildGraphqlBody('query { ping }', '{bad json').ok).toBe(false);
  });

  it('parses TShark tab-separated HTTP and TLS SNI extraction lines', () => {
    const sample = [
      '12\t0.421\t192.168.0.10\t51234\t93.184.216.34\t80\tGET\texample.com\t/api/v1\t\t\t\tcurl/8.0\t\t\t',
      '14\t0.495\t93.184.216.34\t80\t192.168.0.10\t51234\t\t\t\t200\tapplication/json\t0.074\t\t\t\t',
      '21\t1.102\t192.168.0.10\t51240\t1.1.1.1\t443\t\t\t\t\t\t\t\tcloudflare.com\t0x0304\th2'
    ].join('\n');

    const parsed = parseTsharkHttpTlsLines(sample);
    expect(parsed.httpEntries).toHaveLength(2);
    expect(parsed.httpEntries[0]).toMatchObject({
      frameNumber: 12,
      kind: 'request',
      method: 'GET',
      host: 'example.com',
      uri: '/api/v1'
    });
    expect(parsed.httpEntries[1]).toMatchObject({
      frameNumber: 14,
      kind: 'response',
      statusCode: 200,
      responseTimeMs: 74
    });

    expect(parsed.tlsEntries).toHaveLength(1);
    expect(parsed.tlsEntries[0]).toMatchObject({
      frameNumber: 21,
      sni: 'cloudflare.com',
      tlsVersion: 'TLS 1.3',
      alpn: 'h2'
    });
  });

  it('executes a real HTTP API request & forwards through LocalHttpProxyServer cleanly', async () => {
    // Spin up a real local loopback test target server.
    const targetServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ method: req.method, path: req.url, echoed: body || null }));
      });
    });

    await new Promise<void>((resolve) => targetServer.listen(0, '127.0.0.1', () => resolve()));
    const targetAddr = targetServer.address();
    const targetPort = typeof targetAddr === 'object' && targetAddr ? targetAddr.port : 0;

    const proxy = new LocalHttpProxyServer();
    try {
      // 1. Direct API client call with GraphQL mode
      const apiRes = await executeApiRequest({
        method: 'POST',
        url: `http://127.0.0.1:${targetPort}/graphql`,
        headers: [{ name: 'X-Test', value: 'SiNETx' }],
        body: 'query { health }',
        graphqlMode: true
      });
      expect(apiRes.ok).toBe(true);
      expect(apiRes.statusCode).toBe(200);
      expect(apiRes.bodyFormat).toBe('json');
      expect(apiRes.timing.totalMs).toBeGreaterThanOrEqual(0);
      expect(JSON.parse(apiRes.body).echoed).toContain('query { health }');

      // 2. Local loopback proxy start, forward HTTP request, inspect log, and stop cleanly
      const started = await proxy.start(0);
      expect(started.running).toBe(true);
      expect(started.port).toBeGreaterThan(0);

      const proxiedBody = await new Promise<string>((resolve, reject) => {
        const req = http.request(
          {
            host: '127.0.0.1',
            port: started.port!,
            path: `http://127.0.0.1:${targetPort}/proxied-check`,
            method: 'GET',
            headers: { Host: `127.0.0.1:${targetPort}` }
          },
          (res) => {
            let text = '';
            res.on('data', (c) => (text += c));
            res.on('end', () => resolve(text));
          }
        );
        req.on('error', reject);
        req.end();
      });

      expect(JSON.parse(proxiedBody).path).toBe('/proxied-check');
      const statusAfter = proxy.getStatus();
      expect(statusAfter.entries.length).toBeGreaterThanOrEqual(1);
      expect(statusAfter.entries[0].statusCode).toBe(200);
      expect(statusAfter.entries[0].url).toContain('/proxied-check');
    } finally {
      const stopped = await proxy.stop();
      expect(stopped.running).toBe(false);
      await new Promise<void>((resolve) => targetServer.close(() => resolve()));
    }
  });

  it('persists SQLite api_request_history with redacted secrets across reopen and clears cleanly', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-http-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    db1.recordApiHistory({
      executedAt: '2026-12-07T18:00:00.000Z',
      method: 'POST',
      url: 'https://api.bavanet.local/v1/nodes',
      requestHeaders: [
        { name: 'Authorization', value: 'Bearer top-secret-token' },
        { name: 'Accept', value: 'application/json' }
      ],
      requestBodyPreview: '{"ping":true}',
      statusCode: 201,
      totalMs: 42,
      bodyBytes: 128,
      tlsProtocol: 'TLSv1.3',
      error: ''
    });
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const items = db2.listApiHistory(50);
    expect(items).toHaveLength(1);
    expect(items[0].statusCode).toBe(201);
    expect(items[0].tlsProtocol).toBe('TLSv1.3');
    expect(items[0].requestHeaders.find((h) => h.name === 'Authorization')?.value).toBe(
      '[REDACTED]'
    );
    expect(items[0].requestHeaders.find((h) => h.name === 'Accept')?.value).toBe(
      'application/json'
    );

    db2.clearApiHistory();
    expect(db2.listApiHistory(50)).toHaveLength(0);
    db2.close();
  });
});
