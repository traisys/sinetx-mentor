import { execFile } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
import {
  decodeWindowsConsoleOutput,
  parseArpTable,
  parseNetstatE,
  parseNetstatTcpCounts
} from '../../../shared/networkParsers';
import type {
  DashboardInterfaceRow,
  DashboardTelemetrySnapshot
} from '../../../shared/networkTypes';

const execFileAsync = promisify(execFile);

interface CachedAdapterMeta {
  name: string;
  description: string;
  status: string;
  linkSpeed: string | null;
  mac: string | null;
  gateway: string | null;
}

const META_CACHE_TTL_MS = 30_000;

async function fetchWindowsAdapterMeta(): Promise<CachedAdapterMeta[]> {
  if (process.platform !== 'win32') return [];
  const script =
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
    '$adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue); ' +
    '$configs = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue); ' +
    '$gwByIdx = @{}; ' +
    'foreach ($c in $configs) { ' +
    '  if ($c.IPv4DefaultGateway -and $c.IPv4DefaultGateway.NextHop) { ' +
    '    $gwByIdx[$c.InterfaceIndex] = [string]$c.IPv4DefaultGateway.NextHop ' +
    '  } ' +
    '}; ' +
    '$out = foreach ($a in $adapters) { ' +
    '  [PSCustomObject]@{ ' +
    '    Name = [string]$a.Name; ' +
    '    Description = [string]$a.InterfaceDescription; ' +
    '    Status = [string]$a.Status; ' +
    '    LinkSpeed = [string]$a.LinkSpeed; ' +
    '    Mac = [string]$a.MacAddress; ' +
    '    Gateway = if ($gwByIdx.ContainsKey($a.ifIndex)) { $gwByIdx[$a.ifIndex] } else { $null } ' +
    '  } ' +
    '}; ' +
    '@($out) | ConvertTo-Json -Depth 3 -Compress';

  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024 }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed: unknown = JSON.parse(trimmed);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r) => ({
        name: String(r.Name ?? ''),
        description: String(r.Description ?? ''),
        status: String(r.Status ?? 'Unknown'),
        linkSpeed: r.LinkSpeed ? String(r.LinkSpeed) : null,
        mac: r.Mac ? String(r.Mac).replace(/-/g, ':').toLowerCase() : null,
        gateway: r.Gateway ? String(r.Gateway) : null
      }));
  } catch {
    return [];
  }
}

export class NetworkTelemetryCollector {
  private lastSampleAt = 0;
  private lastRxBytes = 0;
  private lastTxBytes = 0;
  private metaCache: CachedAdapterMeta[] = [];
  private metaFetchedAt = 0;
  private metaInFlight: Promise<void> | null = null;

  private ensureMetadata(forceRefresh = false): void {
    const now = Date.now();
    if (!forceRefresh && this.metaCache.length > 0 && now - this.metaFetchedAt < META_CACHE_TTL_MS) {
      return;
    }
    if (this.metaInFlight) return;
    this.metaInFlight = fetchWindowsAdapterMeta()
      .then((items) => {
        if (items.length > 0) {
          this.metaCache = items;
          this.metaFetchedAt = Date.now();
        }
      })
      .finally(() => {
        this.metaInFlight = null;
      });
  }

  async collect(forceMetadataRefresh = false): Promise<DashboardTelemetrySnapshot> {
    if (forceMetadataRefresh || this.metaCache.length === 0) {
      this.ensureMetadata(forceMetadataRefresh);
      // On first call wait briefly for metadata so initial render has rich link speeds/gateways.
      if (this.metaCache.length === 0 && this.metaInFlight) {
        await Promise.race([
          this.metaInFlight,
          new Promise<void>((resolve) => setTimeout(resolve, 6500))
        ]);
      }
    } else {
      this.ensureMetadata(false);
    }

    const [netstatE, netstatTcp, arpOut] = await Promise.all([
      execFileAsync('netstat.exe', ['-e'], {
        windowsHide: true,
        timeout: 4000,
        encoding: 'buffer'
      })
        .then((r) => decodeWindowsConsoleOutput(r.stdout))
        .catch(() => ''),
      execFileAsync('netstat.exe', ['-n', '-p', 'tcp'], {
        windowsHide: true,
        timeout: 4000,
        maxBuffer: 2 * 1024 * 1024,
        encoding: 'buffer'
      })
        .then((r) => decodeWindowsConsoleOutput(r.stdout))
        .catch(() => ''),
      execFileAsync('arp.exe', ['-a'], {
        windowsHide: true,
        timeout: 4000,
        maxBuffer: 1024 * 1024,
        encoding: 'buffer'
      })
        .then((r) => decodeWindowsConsoleOutput(r.stdout))
        .catch(() => '')
    ]);

    const now = Date.now();
    const counters = parseNetstatE(netstatE);
    const tcp = parseNetstatTcpCounts(netstatTcp);
    const arpEntries = parseArpTable(arpOut);
    const arpDynamicCount = arpEntries.filter((entry) => entry.type === 'Dynamic').length;

    let downloadBps = 0;
    let uploadBps = 0;
    if (this.lastSampleAt > 0 && now > this.lastSampleAt) {
      const elapsedSec = (now - this.lastSampleAt) / 1000;
      const rxDelta = counters.rxBytes - this.lastRxBytes;
      const txDelta = counters.txBytes - this.lastTxBytes;
      if (elapsedSec > 0.1) {
        downloadBps = rxDelta >= 0 ? Math.round(rxDelta / elapsedSec) : 0;
        uploadBps = txDelta >= 0 ? Math.round(txDelta / elapsedSec) : 0;
      }
    }
    this.lastSampleAt = now;
    this.lastRxBytes = counters.rxBytes;
    this.lastTxBytes = counters.txBytes;

    const osIfaces = networkInterfaces();
    const interfaces: DashboardInterfaceRow[] = [];

    if (this.metaCache.length > 0) {
      for (const meta of this.metaCache) {
        const osEntries = osIfaces[meta.name] ?? [];
        const ipv4 = osEntries.filter((e) => e.family === 'IPv4').map((e) => e.address);
        const ipv6 = osEntries
          .filter((e) => e.family === 'IPv6' && !e.address.startsWith('fe80:'))
          .map((e) => e.address);
        interfaces.push({
          name: meta.name,
          description: meta.description,
          status: meta.status,
          linkSpeed: meta.linkSpeed,
          mac: meta.mac,
          ipv4,
          ipv6,
          gateway: meta.gateway
        });
      }
    } else {
      for (const [name, entries] of Object.entries(osIfaces)) {
        if (!entries || entries.every((e) => e.internal)) continue;
        const ipv4 = entries.filter((e) => e.family === 'IPv4').map((e) => e.address);
        const ipv6 = entries
          .filter((e) => e.family === 'IPv6' && !e.address.startsWith('fe80:'))
          .map((e) => e.address);
        const mac = entries.find((e) => e.mac && e.mac !== '00:00:00:00:00:00')?.mac ?? null;
        interfaces.push({
          name,
          description: name,
          status: ipv4.length > 0 || ipv6.length > 0 ? 'Up' : 'Unknown',
          linkSpeed: null,
          mac,
          ipv4,
          ipv6,
          gateway: null
        });
      }
    }

    interfaces.sort((a, b) => {
      const aUp = a.status.toLowerCase() === 'up' ? 0 : 1;
      const bUp = b.status.toLowerCase() === 'up' ? 0 : 1;
      if (aUp !== bUp) return aUp - bUp;
      return a.name.localeCompare(b.name);
    });

    const activeInterfacesCount = interfaces.filter(
      (item) => item.status.toLowerCase() === 'up'
    ).length;
    const defaultGateway = interfaces.find((item) => item.gateway)?.gateway ?? null;

    return {
      collectedAt: new Date(now).toISOString(),
      rxBytesTotal: counters.rxBytes,
      txBytesTotal: counters.txBytes,
      downloadBps,
      uploadBps,
      errorsTotal: counters.errors,
      discardsTotal: counters.discards,
      tcpTotal: tcp.total,
      tcpEstablished: tcp.established,
      tcpListening: tcp.listening,
      arpDynamicCount,
      defaultGateway,
      activeInterfacesCount,
      totalInterfacesCount: interfaces.length,
      interfaces
    };
  }
}
