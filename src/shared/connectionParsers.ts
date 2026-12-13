import { lookupWellKnownService } from './networkParsers';
import type {
  ActiveConnectionRow,
  ConnectionProtocol,
  ProcessNetworkSummary
} from './connectionTypes';

/** Splits an endpoint string (`192.168.0.1:443`, `[::]:445`, `*:*`) into address and port. */
export function parseEndpointToken(token: string): { address: string; port: number | null } {
  const trimmed = token.trim();
  if (!trimmed || trimmed === '*:*') {
    return { address: '*', port: null };
  }
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.lastIndexOf(']');
    if (closeIdx !== -1) {
      const address = trimmed.slice(1, closeIdx);
      const portPart = trimmed.slice(closeIdx + 2);
      const port = /^\d+$/.test(portPart) ? Number.parseInt(portPart, 10) : null;
      return { address, port };
    }
  }
  const colonIdx = trimmed.lastIndexOf(':');
  if (colonIdx === -1) {
    return { address: trimmed, port: null };
  }
  const address = trimmed.slice(0, colonIdx);
  const portPart = trimmed.slice(colonIdx + 1);
  const port = /^\d+$/.test(portPart) ? Number.parseInt(portPart, 10) : null;
  return { address, port };
}

export function isLoopbackAddress(address: string): boolean {
  const lower = address.toLowerCase();
  return lower === '127.0.0.1' || lower === '::1' || lower.startsWith('127.');
}

export function isExternalRemoteAddress(address: string): boolean {
  const lower = address.toLowerCase();
  if (!lower || lower === '*' || lower === '0.0.0.0' || lower === '::') return false;
  if (isLoopbackAddress(lower)) return false;
  return true;
}

/** Parses `tasklist.exe /FO CSV /NH` output into a PID -> imageName map. */
export function parseTasklistCsv(stdout: string): Map<number, string> {
  const map = new Map<number, string>();
  map.set(0, 'System Idle Process');
  map.set(4, 'System');

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('"')) continue;
    const match = /^"([^"]+)","(\d+)"/.exec(line);
    if (!match) continue;
    const imageName = match[1].trim();
    const pid = Number.parseInt(match[2], 10);
    if (Number.isFinite(pid) && pid >= 0 && imageName) {
      map.set(pid, imageName);
    }
  }
  return map;
}

/**
 * Parses `netstat.exe -ano` output into structured IPv4/IPv6 TCP and UDP rows
 * enriched with process name, service label, loopback flag, and `isNew` diff.
 */
export function parseNetstatAno(
  stdout: string,
  pidMap: Map<number, string>,
  previousKeys: Set<string> | null
): ActiveConnectionRow[] {
  const rows: ActiveConnectionRow[] = [];

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('TCP') && !line.startsWith('UDP')) continue;

    const parts = line.split(/\s+/);
    const protocol = parts[0] as ConnectionProtocol;

    let localToken = '';
    let remoteToken = '';
    let state = '';
    let pidRaw = '';

    if (protocol === 'TCP') {
      if (parts.length < 5) continue;
      localToken = parts[1];
      remoteToken = parts[2];
      state = parts[3].toUpperCase();
      pidRaw = parts[4];
    } else {
      if (parts.length < 4) continue;
      localToken = parts[1];
      remoteToken = parts[2];
      state = 'UDP';
      pidRaw = parts[3];
    }

    const pid = Number.parseInt(pidRaw, 10);
    if (!Number.isFinite(pid) || pid < 0) continue;

    const local = parseEndpointToken(localToken);
    const remote = parseEndpointToken(remoteToken);
    const processName = pidMap.get(pid) ?? (pid === 0 ? 'System Idle Process' : `PID ${pid}`);

    const remoteSvc = remote.port ? lookupWellKnownService(remote.port) : '—';
    const localSvc = local.port ? lookupWellKnownService(local.port) : '—';
    const service = remoteSvc !== '—' ? remoteSvc : localSvc;

    const isLoopback =
      isLoopbackAddress(local.address) ||
      (remote.address !== '*' &&
        remote.address !== '0.0.0.0' &&
        remote.address !== '::' &&
        isLoopbackAddress(remote.address));

    const key = `${protocol}|${local.address}:${local.port ?? '*'}|${remote.address}:${remote.port ?? '*'}|${pid}`;
    const isNew = previousKeys !== null && !previousKeys.has(key);

    rows.push({
      key,
      protocol,
      localAddress: local.address,
      localPort: local.port,
      remoteAddress: remote.address,
      remotePort: remote.port,
      state,
      pid,
      processName,
      service,
      isLoopback,
      isNew
    });
  }

  // Sort: New first, then ESTABLISHED, then LISTENING, then UDP/others, then by process name.
  const stateRank = (row: ActiveConnectionRow): number => {
    if (row.isNew) return 0;
    if (row.state === 'ESTABLISHED') return 1;
    if (row.state === 'LISTENING') return 2;
    if (row.protocol === 'UDP') return 3;
    return 4;
  };

  rows.sort((a, b) => {
    const rDiff = stateRank(a) - stateRank(b);
    if (rDiff !== 0) return rDiff;
    return a.processName.localeCompare(b.processName) || a.pid - b.pid;
  });

  return rows;
}

/** Aggregates active connections by Windows application name for summary & Dashboard. */
export function aggregateConnectionsByApplication(
  connections: ActiveConnectionRow[]
): ProcessNetworkSummary[] {
  const byApp = new Map<
    string,
    {
      pids: Set<number>;
      totalSockets: number;
      tcpEstablished: number;
      tcpListening: number;
      udpEndpoints: number;
      remoteHosts: Set<string>;
    }
  >();

  for (const conn of connections) {
    let entry = byApp.get(conn.processName);
    if (!entry) {
      entry = {
        pids: new Set<number>(),
        totalSockets: 0,
        tcpEstablished: 0,
        tcpListening: 0,
        udpEndpoints: 0,
        remoteHosts: new Set<string>()
      };
      byApp.set(conn.processName, entry);
    }
    entry.pids.add(conn.pid);
    entry.totalSockets += 1;
    if (conn.protocol === 'TCP') {
      if (conn.state === 'ESTABLISHED') entry.tcpEstablished += 1;
      else if (conn.state === 'LISTENING') entry.tcpListening += 1;
    } else {
      entry.udpEndpoints += 1;
    }
    if (isExternalRemoteAddress(conn.remoteAddress)) {
      entry.remoteHosts.add(conn.remoteAddress);
    }
  }

  return Array.from(byApp.entries())
    .map(([processName, data]) => ({
      processName,
      pids: Array.from(data.pids).sort((a, b) => a - b),
      totalSockets: data.totalSockets,
      tcpEstablished: data.tcpEstablished,
      tcpListening: data.tcpListening,
      udpEndpoints: data.udpEndpoints,
      uniqueRemoteHosts: data.remoteHosts.size
    }))
    .sort(
      (a, b) =>
        b.tcpEstablished - a.tcpEstablished ||
        b.totalSockets - a.totalSockets ||
        a.processName.localeCompare(b.processName)
    );
}
