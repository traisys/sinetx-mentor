import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { promises as dns } from 'node:dns';
import { Socket } from 'node:net';
import { networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
import { CaptureProcessRegistry } from '../capture/processRegistry';
import {
  decodeWindowsConsoleOutput,
  isIpLiteral,
  lookupWellKnownService,
  parseArpTable,
  parsePingLine,
  parsePortSpec,
  parseTracertHopLine,
  validateHostOrIp
} from '../../../shared/networkParsers';
import type {
  ArpTableEntry,
  DnsLookupResult,
  DnsRecordEntry,
  IpConfigInterface,
  PingStartOptions,
  PingStreamEvent,
  PortCheckItem,
  PortCheckOptions,
  PortCheckResult,
  RouteTableEntry,
  TracerouteStartOptions,
  TracerouteStreamEvent
} from '../../../shared/networkTypes';

const execFileAsync = promisify(execFile);

export interface NetworkDiagnosticsCallbacks {
  onPingEvent: (event: PingStreamEvent) => void;
  onTracerouteEvent: (event: TracerouteStreamEvent) => void;
  onLog?: (message: string) => void;
}

function probeSingleTcpPort(
  host: string,
  port: number,
  timeoutMs: number
): Promise<PortCheckItem> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const socket = new Socket();
    let settled = false;

    const finish = (status: PortCheckItem['status']) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({
        port,
        service: lookupWellKnownService(port),
        status,
        latencyMs: Date.now() - startedAt
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish('open'));
    socket.once('timeout', () => finish('timeout'));
    socket.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'ETIMEDOUT') finish('timeout');
      else finish('closed');
    });

    socket.connect(port, host);
  });
}

export class NetworkDiagnosticsManager {
  private readonly registry = new CaptureProcessRegistry();
  private readonly callbacks: NetworkDiagnosticsCallbacks;
  private activePing: { sessionId: string; child: ChildProcess } | null = null;
  private activeTraceroute: { sessionId: string; child: ChildProcess } | null = null;

  constructor(callbacks: NetworkDiagnosticsCallbacks) {
    this.callbacks = callbacks;
  }

  async startPing(options: PingStartOptions): Promise<{ sessionId: string; host: string }> {
    const host = validateHostOrIp(options.host);
    if (!host) {
      throw new Error('Invalid hostname or IP address.');
    }

    await this.stopPing();

    const sessionId = `ping-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const args: string[] = [];
    if (options.continuous) {
      args.push('-t', host);
    } else {
      const count = Math.max(1, Math.min(20, Math.round(options.count ?? 4)));
      args.push('-n', String(count), host);
    }

    const child = spawn('ping.exe', args, {
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    this.activePing = { sessionId, child };
    this.registry.register(child);
    this.callbacks.onLog?.(
      `Ping started | session=${sessionId} | host=${host} | continuous=${options.continuous}`
    );

    let seq = 0;
    let remainder = '';

    child.stdout?.on('data', (chunk: Buffer) => {
      if (this.activePing?.sessionId !== sessionId) return;
      const text = decodeWindowsConsoleOutput(chunk);
      const lines = (remainder + text).split(/\r?\n/);
      remainder = lines.pop() ?? '';
      for (const line of lines) {
        const parsed = parsePingLine(line, seq + 1, host);
        if (parsed) {
          seq += 1;
          this.callbacks.onPingEvent({ sessionId, kind: 'sample', sample: parsed });
        }
      }
    });

    child.once('error', (error: Error) => {
      if (this.activePing?.sessionId !== sessionId) return;
      this.activePing = null;
      this.callbacks.onPingEvent({
        sessionId,
        kind: 'error',
        error: `ping.exe failed: ${error.message}`
      });
    });

    child.once('close', () => {
      if (this.activePing?.sessionId !== sessionId) return;
      if (remainder.trim()) {
        const parsed = parsePingLine(remainder, seq + 1, host);
        if (parsed) {
          seq += 1;
          this.callbacks.onPingEvent({ sessionId, kind: 'sample', sample: parsed });
        }
      }
      this.activePing = null;
      this.callbacks.onPingEvent({ sessionId, kind: 'done' });
    });

    return { sessionId, host };
  }

  async stopPing(): Promise<{ ok: boolean }> {
    const current = this.activePing;
    if (!current) return { ok: true };
    this.activePing = null;
    await this.registry.terminateProcess(current.child);
    this.callbacks.onPingEvent({ sessionId: current.sessionId, kind: 'done' });
    return { ok: true };
  }

  async startTraceroute(
    options: TracerouteStartOptions
  ): Promise<{ sessionId: string; host: string }> {
    const host = validateHostOrIp(options.host);
    if (!host) {
      throw new Error('Invalid hostname or IP address.');
    }

    await this.stopTraceroute();

    const sessionId = `trace-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const maxHops = Math.max(1, Math.min(30, Math.round(options.maxHops ?? 20)));
    const args: string[] = [];
    if (!options.resolveHostnames) {
      args.push('-d');
    }
    args.push('-h', String(maxHops), '-w', '1500', host);

    const child = spawn('tracert.exe', args, {
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    this.activeTraceroute = { sessionId, child };
    this.registry.register(child);
    this.callbacks.onLog?.(
      `Traceroute started | session=${sessionId} | host=${host} | maxHops=${maxHops}`
    );

    let remainder = '';

    child.stdout?.on('data', (chunk: Buffer) => {
      if (this.activeTraceroute?.sessionId !== sessionId) return;
      const text = decodeWindowsConsoleOutput(chunk);
      const lines = (remainder + text).split(/\r?\n/);
      remainder = lines.pop() ?? '';
      for (const line of lines) {
        const hop = parseTracertHopLine(line);
        if (hop) {
          this.callbacks.onTracerouteEvent({ sessionId, kind: 'hop', hop });
        }
      }
    });

    child.once('error', (error: Error) => {
      if (this.activeTraceroute?.sessionId !== sessionId) return;
      this.activeTraceroute = null;
      this.callbacks.onTracerouteEvent({
        sessionId,
        kind: 'error',
        error: `tracert.exe failed: ${error.message}`
      });
    });

    child.once('close', () => {
      if (this.activeTraceroute?.sessionId !== sessionId) return;
      if (remainder.trim()) {
        const hop = parseTracertHopLine(remainder);
        if (hop) {
          this.callbacks.onTracerouteEvent({ sessionId, kind: 'hop', hop });
        }
      }
      this.activeTraceroute = null;
      this.callbacks.onTracerouteEvent({ sessionId, kind: 'done' });
    });

    return { sessionId, host };
  }

  async stopTraceroute(): Promise<{ ok: boolean }> {
    const current = this.activeTraceroute;
    if (!current) return { ok: true };
    this.activeTraceroute = null;
    await this.registry.terminateProcess(current.child);
    this.callbacks.onTracerouteEvent({ sessionId: current.sessionId, kind: 'done' });
    return { ok: true };
  }

  async runDnsLookup(rawQuery: string): Promise<DnsLookupResult> {
    const query = validateHostOrIp(rawQuery);
    const startedAt = Date.now();
    if (!query) {
      return {
        ok: false,
        query: String(rawQuery ?? ''),
        mode: 'forward',
        durationMs: 0,
        records: [],
        error: 'Invalid hostname or IP address.'
      };
    }

    if (isIpLiteral(query)) {
      try {
        const hostnames = await dns.reverse(query);
        return {
          ok: true,
          query,
          mode: 'reverse',
          durationMs: Date.now() - startedAt,
          records: hostnames.map((value) => ({ type: 'PTR', value }))
        };
      } catch (error) {
        return {
          ok: false,
          query,
          mode: 'reverse',
          durationMs: Date.now() - startedAt,
          records: [],
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }

    const [aRes, aaaaRes, mxRes, nsRes, txtRes, cnameRes] = await Promise.allSettled([
      dns.resolve4(query),
      dns.resolve6(query),
      dns.resolveMx(query),
      dns.resolveNs(query),
      dns.resolveTxt(query),
      dns.resolveCname(query)
    ]);

    const records: DnsRecordEntry[] = [];
    if (aRes.status === 'fulfilled') {
      for (const ip of aRes.value) records.push({ type: 'A', value: ip });
    }
    if (aaaaRes.status === 'fulfilled') {
      for (const ip of aaaaRes.value) records.push({ type: 'AAAA', value: ip });
    }
    if (cnameRes.status === 'fulfilled') {
      for (const val of cnameRes.value) records.push({ type: 'CNAME', value: val });
    }
    if (mxRes.status === 'fulfilled') {
      for (const mx of mxRes.value) {
        records.push({ type: 'MX', value: mx.exchange, priority: mx.priority });
      }
    }
    if (nsRes.status === 'fulfilled') {
      for (const ns of nsRes.value) records.push({ type: 'NS', value: ns });
    }
    if (txtRes.status === 'fulfilled') {
      for (const chunks of txtRes.value) records.push({ type: 'TXT', value: chunks.join('') });
    }

    if (records.length === 0) {
      // Fallback to OS resolver (handles `localhost` and hosts-file entries).
      try {
        const resolved = await dns.lookup(query, { all: true });
        for (const entry of resolved) {
          records.push({
            type: entry.family === 6 ? 'AAAA' : 'A',
            value: entry.address
          });
        }
      } catch {
        // Keep original DNS error below.
      }
    }

    if (records.length === 0) {
      const firstErr =
        aRes.status === 'rejected'
          ? aRes.reason instanceof Error
            ? aRes.reason.message
            : String(aRes.reason)
          : 'No DNS records found.';
      return {
        ok: false,
        query,
        mode: 'forward',
        durationMs: Date.now() - startedAt,
        records: [],
        error: firstErr
      };
    }

    return {
      ok: true,
      query,
      mode: 'forward',
      durationMs: Date.now() - startedAt,
      records
    };
  }

  async runPortCheck(options: PortCheckOptions): Promise<PortCheckResult> {
    const host = validateHostOrIp(options.host);
    const startedAt = Date.now();
    if (!host) {
      return {
        ok: false,
        host: String(options.host ?? ''),
        durationMs: 0,
        results: [],
        error: 'Invalid hostname or IP address.'
      };
    }

    const parsedPorts = parsePortSpec(options.portsSpec);
    if (!parsedPorts.ok) {
      return {
        ok: false,
        host,
        durationMs: 0,
        results: [],
        error: parsedPorts.error
      };
    }

    const timeoutMs = Math.max(300, Math.min(5000, Math.round(options.timeoutMs ?? 1500)));
    const results: PortCheckItem[] = [];

    // Probe in small concurrent batches of 12 to keep sockets polite and fast.
    const batchSize = 12;
    for (let i = 0; i < parsedPorts.ports.length; i += batchSize) {
      const slice = parsedPorts.ports.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        slice.map((port) => probeSingleTcpPort(host, port, timeoutMs))
      );
      results.push(...batchResults);
    }

    return {
      ok: true,
      host,
      durationMs: Date.now() - startedAt,
      results
    };
  }

  async getIpConfiguration(): Promise<IpConfigInterface[]> {
    if (process.platform === 'win32') {
      const script =
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
        '$adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue); ' +
        '$configs = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue); ' +
        '$ifaces = @(Get-NetIPInterface -AddressFamily IPv4 -ErrorAction SilentlyContinue); ' +
        '$cfgByIdx = @{}; foreach ($c in $configs) { $cfgByIdx[$c.InterfaceIndex] = $c }; ' +
        '$dhcpByIdx = @{}; foreach ($i in $ifaces) { $dhcpByIdx[$i.InterfaceIndex] = ($i.Dhcp -eq "Enabled") }; ' +
        '$out = foreach ($a in $adapters) { ' +
        '  $c = $cfgByIdx[$a.ifIndex]; ' +
        '  $ipv4 = @(); if ($c -and $c.IPv4Address) { $ipv4 = @($c.IPv4Address | ForEach-Object { "$($_.IPAddress)/$($_.PrefixLength)" }) }; ' +
        '  $ipv6 = @(); if ($c -and $c.IPv6Address) { $ipv6 = @($c.IPv6Address | ForEach-Object { "$($_.IPAddress)/$($_.PrefixLength)" }) }; ' +
        '  $gw = @(); if ($c -and $c.IPv4DefaultGateway) { $gw = @($c.IPv4DefaultGateway | ForEach-Object { [string]$_.NextHop }) }; ' +
        '  $dns = @(); if ($c -and $c.DNSServer) { $dns = @($c.DNSServer | ForEach-Object { $_.ServerAddresses } | Where-Object { $_ }) }; ' +
        '  [PSCustomObject]@{ ' +
        '    Name = [string]$a.Name; Description = [string]$a.InterfaceDescription; Status = [string]$a.Status; ' +
        '    Mac = [string]$a.MacAddress; LinkSpeed = [string]$a.LinkSpeed; ' +
        '    Dhcp = if ($dhcpByIdx.ContainsKey($a.ifIndex)) { $dhcpByIdx[$a.ifIndex] } else { $null }; ' +
        '    IPv4 = $ipv4; IPv6 = $ipv6; Gateway = $gw; Dns = $dns ' +
        '  } ' +
        '}; ' +
        '@($out) | ConvertTo-Json -Depth 4 -Compress';
      const encoded = Buffer.from(script, 'utf16le').toString('base64');

      try {
        const { stdout } = await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
          { windowsHide: true, timeout: 12000, maxBuffer: 2 * 1024 * 1024 }
        );
        const trimmed = stdout.trim();
        if (trimmed) {
          const parsed: unknown = JSON.parse(trimmed);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          return list
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .map((r) => ({
              name: String(r.Name ?? ''),
              description: String(r.Description ?? ''),
              status: String(r.Status ?? 'Unknown'),
              mac: r.Mac ? String(r.Mac).replace(/-/g, ':').toLowerCase() : null,
              linkSpeed: r.LinkSpeed ? String(r.LinkSpeed) : null,
              dhcpEnabled: typeof r.Dhcp === 'boolean' ? r.Dhcp : null,
              ipv4: Array.isArray(r.IPv4) ? r.IPv4.map(String) : [],
              ipv6: Array.isArray(r.IPv6) ? r.IPv6.map(String) : [],
              defaultGateway: Array.isArray(r.Gateway) ? r.Gateway.map(String) : [],
              dnsServers: Array.isArray(r.Dns) ? r.Dns.map(String) : []
            }));
        }
      } catch {
        // Fall through to Node os.networkInterfaces fallback.
      }
    }

    const osIfaces = networkInterfaces();
    return Object.entries(osIfaces)
      .filter(([, list]) => list && !list.every((e) => e.internal))
      .map(([name, list]) => ({
        name,
        description: name,
        status: 'Up',
        mac: list?.find((e) => e.mac && e.mac !== '00:00:00:00:00:00')?.mac ?? null,
        linkSpeed: null,
        dhcpEnabled: null,
        ipv4: (list ?? []).filter((e) => e.family === 'IPv4').map((e) => e.cidr ?? e.address),
        ipv6: (list ?? []).filter((e) => e.family === 'IPv6').map((e) => e.cidr ?? e.address),
        defaultGateway: [],
        dnsServers: []
      }));
  }

  async getArpTable(): Promise<ArpTableEntry[]> {
    try {
      const { stdout } = await execFileAsync('arp.exe', ['-a'], {
        windowsHide: true,
        timeout: 5000,
        maxBuffer: 2 * 1024 * 1024,
        encoding: 'buffer'
      });
      return parseArpTable(decodeWindowsConsoleOutput(stdout));
    } catch {
      return [];
    }
  }

  async getRoutingTable(): Promise<RouteTableEntry[]> {
    if (process.platform !== 'win32') return [];
    const script =
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
      '$routes = @(Get-NetRoute -ErrorAction SilentlyContinue | Select-Object DestinationPrefix, NextHop, InterfaceAlias, RouteMetric, AddressFamily); ' +
      '$routes | ConvertTo-Json -Depth 3 -Compress';
    const encoded = Buffer.from(script, 'utf16le').toString('base64');

    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
        { windowsHide: true, timeout: 12000, maxBuffer: 4 * 1024 * 1024 }
      );
      const trimmed = stdout.trim();
      if (!trimmed) return [];
      const parsed: unknown = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      return list
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r) => ({
          destinationPrefix: String(r.DestinationPrefix ?? ''),
          nextHop: String(r.NextHop ?? ''),
          interfaceAlias: String(r.InterfaceAlias ?? ''),
          routeMetric: Number(r.RouteMetric ?? 0),
          addressFamily: (Number(r.AddressFamily) === 23 || String(r.AddressFamily) === 'IPv6'
            ? 'IPv6'
            : 'IPv4') as 'IPv4' | 'IPv6'
        }))
        .sort((a, b) => {
          if (a.addressFamily !== b.addressFamily) {
            return a.addressFamily === 'IPv4' ? -1 : 1;
          }
          return a.routeMetric - b.routeMetric;
        });
    } catch {
      return [];
    }
  }

  async shutdown(): Promise<void> {
    this.activePing = null;
    this.activeTraceroute = null;
    await this.registry.terminateAll();
  }

  shutdownSync(): void {
    this.activePing = null;
    this.activeTraceroute = null;
    this.registry.terminateAllSync();
  }
}
