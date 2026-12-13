import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { AppDatabase } from '../../database';
import {
  aggregateConnectionsByApplication,
  isExternalRemoteAddress,
  parseNetstatAno,
  parseTasklistCsv
} from '../../../shared/connectionParsers';
import type { ConnectionSnapshot } from '../../../shared/connectionTypes';
import { decodeWindowsConsoleOutput } from '../../../shared/networkParsers';

const execFileAsync = promisify(execFile);

const PID_CACHE_TTL_MS = 10_000;

export class ConnectionMonitorEngine {
  private pidMap = new Map<number, string>([
    [0, 'System Idle Process'],
    [4, 'System']
  ]);
  private pidMapFetchedAt = 0;
  private pidRefreshInFlight: Promise<void> | null = null;
  private previousKeys: Set<string> | null = null;

  private async refreshPidMap(): Promise<void> {
    if (this.pidRefreshInFlight) {
      await this.pidRefreshInFlight;
      return;
    }
    this.pidRefreshInFlight = execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
      windowsHide: true,
      timeout: 10000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: 'buffer'
    })
      .then((res) => {
        const parsed = parseTasklistCsv(decodeWindowsConsoleOutput(res.stdout));
        if (parsed.size > 0) {
          this.pidMap = parsed;
          this.pidMapFetchedAt = Date.now();
        }
      })
      .catch(() => {
        // Keep last known PID map if tasklist briefly times out.
      })
      .finally(() => {
        this.pidRefreshInFlight = null;
      });
    await this.pidRefreshInFlight;
  }

  async collect(database?: AppDatabase | null, forceRefresh = false): Promise<ConnectionSnapshot> {
    const now = Date.now();
    const cacheStale = forceRefresh || this.pidMapFetchedAt === 0 || now - this.pidMapFetchedAt > PID_CACHE_TTL_MS;

    // Fetch netstat immediately; refresh tasklist in parallel if stale.
    const [netstatOut] = await Promise.all([
      execFileAsync('netstat.exe', ['-ano'], {
        windowsHide: true,
        timeout: 6000,
        maxBuffer: 4 * 1024 * 1024,
        encoding: 'buffer'
      })
        .then((res) => decodeWindowsConsoleOutput(res.stdout))
        .catch(() => ''),
      cacheStale ? this.refreshPidMap() : Promise.resolve()
    ]);

    let connections = parseNetstatAno(netstatOut, this.pidMap, this.previousKeys);

    // If any unseen PID appeared while cache was warm, refresh tasklist once so names resolve.
    if (!cacheStale && connections.some((c) => c.pid > 4 && !this.pidMap.has(c.pid))) {
      await this.refreshPidMap();
      connections = parseNetstatAno(netstatOut, this.pidMap, this.previousKeys);
    }

    const collectedAt = new Date().toISOString();

    // Persist newly seen external ESTABLISHED TCP connections into SQLite history.
    if (database) {
      const externalEstablished = connections.filter(
        (c) =>
          c.protocol === 'TCP' &&
          c.state === 'ESTABLISHED' &&
          c.remotePort !== null &&
          c.localPort !== null &&
          isExternalRemoteAddress(c.remoteAddress) &&
          (this.previousKeys === null || c.isNew)
      );
      if (externalEstablished.length > 0) {
        database.recordConnectionHistory(externalEstablished, collectedAt);
      }
    }

    this.previousKeys = new Set(connections.map((c) => c.key));

    const byApplication = aggregateConnectionsByApplication(connections);
    const tcpCount = connections.filter((c) => c.protocol === 'TCP').length;
    const udpCount = connections.length - tcpCount;
    const establishedCount = connections.filter((c) => c.state === 'ESTABLISHED').length;
    const listeningCount = connections.filter((c) => c.state === 'LISTENING').length;
    const newCount = connections.filter((c) => c.isNew).length;

    return {
      collectedAt,
      totalCount: connections.length,
      tcpCount,
      udpCount,
      establishedCount,
      listeningCount,
      newCount,
      connections,
      byApplication
    };
  }
}
