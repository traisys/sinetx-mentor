import https from 'node:https';
import { performance } from 'node:perf_hooks';
import type { SpeedTestProgressEvent } from '../../../shared/networkTypes';

export interface SpeedTestCallbacks {
  onEvent: (event: SpeedTestProgressEvent) => void;
  onLog?: (message: string) => void;
}

const SPEED_HOST = 'speed.cloudflare.com';
const SERVER_LABEL = 'Cloudflare';
const DOWNLOAD_BYTES = 25_000_000; // 25 MB cap
const DOWNLOAD_MAX_MS = 5500;
const UPLOAD_CHUNK_SIZES = [1_000_000, 2_000_000, 4_000_000]; // 1 MB -> 2 MB -> 4 MB
const UPLOAD_MAX_MS = 5500;
const REQUEST_TIMEOUT_MS = 12_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function bytesToMbps(bytes: number, durationMs: number): number {
  if (bytes <= 0 || durationMs <= 0) return 0;
  return round1((bytes * 8) / (durationMs / 1000) / 1_000_000);
}

/**
 * Pure Node.js HTTPS internet speed test engine (Ping + Download + Upload).
 * Runs in the Electron main process with explicit AbortController cancellation.
 */
export class SpeedTestEngine {
  private readonly callbacks: SpeedTestCallbacks;
  private activeSession: { sessionId: string; controller: AbortController } | null = null;

  constructor(callbacks: SpeedTestCallbacks) {
    this.callbacks = callbacks;
  }

  async start(): Promise<{ sessionId: string }> {
    this.stopSync();

    const sessionId = `speed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const controller = new AbortController();
    this.activeSession = { sessionId, controller };

    void this.runSession(sessionId, controller);
    return { sessionId };
  }

  async stop(): Promise<{ ok: boolean }> {
    const hadActive = this.stopSync();
    return { ok: hadActive };
  }

  async shutdown(): Promise<void> {
    this.stopSync();
  }

  shutdownSync(): void {
    this.stopSync();
  }

  private stopSync(): boolean {
    if (!this.activeSession) return false;
    const { sessionId, controller } = this.activeSession;
    this.activeSession = null;
    controller.abort();
    this.callbacks.onLog?.(`Speed test ${sessionId} cancelled.`);
    return true;
  }

  private isActive(sessionId: string, controller: AbortController): boolean {
    return !controller.signal.aborted && this.activeSession?.sessionId === sessionId;
  }

  private emit(event: SpeedTestProgressEvent): void {
    this.callbacks.onEvent(event);
  }

  private async runSession(sessionId: string, controller: AbortController): Promise<void> {
    const agent = new https.Agent({ keepAlive: true, maxSockets: 2 });
    let pingMs: number | null = null;
    let downloadMbps: number | null = null;
    let uploadMbps: number | null = null;

    try {
      // Phase 1: Ping (0% -> 15%)
      this.emit({
        sessionId,
        phase: 'ping',
        pingMs: null,
        downloadMbps: null,
        uploadMbps: null,
        progressPercent: 5,
        serverLabel: SERVER_LABEL
      });

      pingMs = await this.measurePing(agent, controller.signal);
      if (!this.isActive(sessionId, controller)) return;

      this.emit({
        sessionId,
        phase: 'download',
        pingMs,
        downloadMbps: null,
        uploadMbps: null,
        progressPercent: 18,
        serverLabel: SERVER_LABEL
      });

      // Phase 2: Download (18% -> 62%)
      downloadMbps = await this.measureDownload(agent, controller.signal, (liveMbps, frac) => {
        if (!this.isActive(sessionId, controller)) return;
        this.emit({
          sessionId,
          phase: 'download',
          pingMs,
          downloadMbps: liveMbps,
          uploadMbps: null,
          progressPercent: Math.min(62, Math.round(18 + frac * 44)),
          serverLabel: SERVER_LABEL
        });
      });
      if (!this.isActive(sessionId, controller)) return;

      this.emit({
        sessionId,
        phase: 'upload',
        pingMs,
        downloadMbps,
        uploadMbps: null,
        progressPercent: 64,
        serverLabel: SERVER_LABEL
      });

      // Phase 3: Upload (64% -> 100%)
      uploadMbps = await this.measureUpload(agent, controller.signal, (liveMbps, frac) => {
        if (!this.isActive(sessionId, controller)) return;
        this.emit({
          sessionId,
          phase: 'upload',
          pingMs,
          downloadMbps,
          uploadMbps: liveMbps,
          progressPercent: Math.min(98, Math.round(64 + frac * 34)),
          serverLabel: SERVER_LABEL
        });
      });
      if (!this.isActive(sessionId, controller)) return;

      this.activeSession = null;
      this.callbacks.onLog?.(
        `Speed test completed: ping=${pingMs}ms down=${downloadMbps}Mbps up=${uploadMbps}Mbps`
      );
      this.emit({
        sessionId,
        phase: 'done',
        pingMs,
        downloadMbps,
        uploadMbps,
        progressPercent: 100,
        serverLabel: SERVER_LABEL,
        completedAt: new Date().toISOString()
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      if (this.activeSession?.sessionId === sessionId) {
        this.activeSession = null;
      }
      const message = err instanceof Error ? err.message : 'Speed test failed.';
      this.callbacks.onLog?.(`Speed test failed: ${message}`);
      this.emit({
        sessionId,
        phase: 'error',
        pingMs,
        downloadMbps,
        uploadMbps,
        progressPercent: 0,
        serverLabel: SERVER_LABEL,
        error: message
      });
    } finally {
      agent.destroy();
    }
  }

  private async measurePing(agent: https.Agent, signal: AbortSignal): Promise<number> {
    const samples: number[] = [];
    // 1 warm-up + 3 measured requests over keep-alive connection
    for (let i = 0; i < 4; i++) {
      if (signal.aborted) throw new Error('Aborted');
      const start = performance.now();
      await this.singlePing(agent, signal);
      const elapsed = performance.now() - start;
      if (i > 0) {
        samples.push(elapsed);
      }
    }
    return Math.max(1, Math.round(computeMedian(samples)));
  }

  private singlePing(agent: https.Agent, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: SPEED_HOST,
          path: `/__down?bytes=0&t=${Date.now()}`,
          method: 'GET',
          agent,
          headers: { 'Cache-Control': 'no-cache' },
          timeout: REQUEST_TIMEOUT_MS
        },
        (res) => {
          res.resume();
          res.once('end', () => {
            if ((res.statusCode ?? 0) >= 400) {
              reject(new Error(`HTTP ${res.statusCode} from speed test server.`));
            } else {
              resolve();
            }
          });
          res.once('error', reject);
        }
      );

      const onAbort = () => {
        req.destroy(new Error('Aborted'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      req.once('timeout', () => {
        req.destroy(new Error('Speed test server timed out.'));
      });
      req.once('error', (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      });
      req.once('close', () => {
        signal.removeEventListener('abort', onAbort);
      });
      req.end();
    });
  }

  private measureDownload(
    agent: https.Agent,
    signal: AbortSignal,
    onProgress: (mbps: number, fraction: number) => void
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      let bytesReceived = 0;
      let startedAt = 0;
      let lastEmitAt = 0;
      let settled = false;
      let softTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (softTimer) {
          clearTimeout(softTimer);
          softTimer = null;
        }
        signal.removeEventListener('abort', onAbort);
      };

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (err) {
          reject(err);
          return;
        }
        const elapsed = Math.max(1, performance.now() - (startedAt || performance.now()));
        if (bytesReceived <= 0) {
          reject(new Error('No download data received.'));
          return;
        }
        resolve(bytesToMbps(bytesReceived, elapsed));
      };

      const req = https.request(
        {
          hostname: SPEED_HOST,
          path: `/__down?bytes=${DOWNLOAD_BYTES}&t=${Date.now()}`,
          method: 'GET',
          agent,
          headers: { 'Cache-Control': 'no-cache' },
          timeout: REQUEST_TIMEOUT_MS
        },
        (res) => {
          if ((res.statusCode ?? 0) >= 400) {
            res.resume();
            finish(new Error(`HTTP ${res.statusCode} during download test.`));
            return;
          }

          startedAt = performance.now();
          lastEmitAt = startedAt;

          softTimer = setTimeout(() => {
            if (!settled && bytesReceived > 0) {
              res.destroy();
              finish();
            }
          }, DOWNLOAD_MAX_MS);

          res.on('data', (chunk: Buffer) => {
            bytesReceived += chunk.length;
            const now = performance.now();
            if (now - lastEmitAt >= 200) {
              lastEmitAt = now;
              const elapsed = Math.max(1, now - startedAt);
              const byteFrac = bytesReceived / DOWNLOAD_BYTES;
              const timeFrac = elapsed / DOWNLOAD_MAX_MS;
              onProgress(bytesToMbps(bytesReceived, elapsed), Math.min(1, Math.max(byteFrac, timeFrac)));
            }
          });

          res.once('end', () => finish());
          res.once('error', (err) => {
            if (!settled) {
              finish(err);
            }
          });
        }
      );

      const onAbort = () => {
        req.destroy();
        finish(new Error('Aborted'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      req.once('timeout', () => {
        req.destroy();
        finish(new Error('Download test timed out.'));
      });
      req.once('error', (err) => {
        if (!settled) finish(err);
      });
      req.end();
    });
  }

  private async measureUpload(
    agent: https.Agent,
    signal: AbortSignal,
    onProgress: (mbps: number, fraction: number) => void
  ): Promise<number> {
    let totalBytes = 0;
    let totalMs = 0;
    const overallStart = performance.now();

    for (let i = 0; i < UPLOAD_CHUNK_SIZES.length; i++) {
      if (signal.aborted) throw new Error('Aborted');
      const chunkSize = UPLOAD_CHUNK_SIZES[i];
      const elapsedChunkMs = await this.singleUpload(agent, chunkSize, signal);
      totalBytes += chunkSize;
      totalMs += elapsedChunkMs;

      const currentMbps = bytesToMbps(totalBytes, totalMs);
      const frac = Math.min(1, (i + 1) / UPLOAD_CHUNK_SIZES.length);
      onProgress(currentMbps, frac);

      if (performance.now() - overallStart >= UPLOAD_MAX_MS) {
        break;
      }
    }

    if (totalBytes <= 0 || totalMs <= 0) {
      throw new Error('No upload data sent.');
    }
    return bytesToMbps(totalBytes, totalMs);
  }

  private singleUpload(agent: https.Agent, byteLength: number, signal: AbortSignal): Promise<number> {
    return new Promise((resolve, reject) => {
      const payload = Buffer.alloc(byteLength, 0x61);
      let settled = false;

      const finish = (err: Error | null, elapsedMs = 0) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        if (err) reject(err);
        else resolve(elapsedMs);
      };

      const start = performance.now();
      const req = https.request(
        {
          hostname: SPEED_HOST,
          path: `/__up?t=${Date.now()}`,
          method: 'POST',
          agent,
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': byteLength,
            'Cache-Control': 'no-cache'
          },
          timeout: REQUEST_TIMEOUT_MS
        },
        (res) => {
          res.resume();
          res.once('end', () => {
            if ((res.statusCode ?? 0) >= 400) {
              finish(new Error(`HTTP ${res.statusCode} during upload test.`));
            } else {
              finish(null, Math.max(1, performance.now() - start));
            }
          });
          res.once('error', (err) => finish(err));
        }
      );

      const onAbort = () => {
        req.destroy();
        finish(new Error('Aborted'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      req.once('timeout', () => {
        req.destroy();
        finish(new Error('Upload test timed out.'));
      });
      req.once('error', (err) => finish(err));

      req.end(payload);
    });
  }
}
