import { execFile, spawn } from 'node:child_process';
import { promises as dns } from 'node:dns';
import { Socket } from 'node:net';
import { hostname as osHostname, networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
import type { AppDatabase } from '../../database';
import { CaptureProcessRegistry } from '../capture/processRegistry';
import {
  decodeWindowsConsoleOutput,
  lookupWellKnownService,
  parseArpTable,
  parsePingLine
} from '../../../shared/networkParsers';
import { lookupOuiVendor, normalizeMac } from '../../../shared/ouiVendors';
import {
  SCAN_PROFILE_PORTS,
  cidrFromIpAndMask,
  computeScanDiff,
  ipv4ToInt,
  parseScanTargetRange
} from '../../../shared/scannerParsers';
import type {
  DiscoveredOpenPort,
  LocalSubnetSuggestion,
  ScanProgressSnapshot,
  ScanStartOptions,
  ScanStreamEvent,
  ScannedHostResult
} from '../../../shared/scannerTypes';

const execFileAsync = promisify(execFile);

export interface NetworkScannerCallbacks {
  onEvent: (event: ScanStreamEvent) => void;
  onLog?: (message: string) => void;
}

/** Detects active local IPv4 subnets suitable for one-click LAN scanning. */
export function detectLocalSubnets(): LocalSubnetSuggestion[] {
  const ifaces = networkInterfaces();
  const seenCidrs = new Set<string>();
  const suggestions: LocalSubnetSuggestion[] = [];

  for (const [interfaceName, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      const calc = cidrFromIpAndMask(entry.address, entry.netmask);
      if (!calc || seenCidrs.has(calc.cidr)) continue;
      seenCidrs.add(calc.cidr);
      suggestions.push({
        interfaceName,
        ip: entry.address,
        cidr: calc.cidr,
        hostCount: calc.hostCount
      });
    }
  }

  return suggestions;
}

function getLocalIpv4Map(): Map<string, { mac: string; hostname: string }> {
  const map = new Map<string, { mac: string; hostname: string }>();
  const localName = osHostname();
  const ifaces = networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4') {
        const mac = entry.mac && entry.mac !== '00:00:00:00:00:00' ? normalizeMac(entry.mac) : '';
        map.set(entry.address, { mac, hostname: localName });
      }
    }
  }
  return map;
}

function probeTcpAlive(ip: string, port: number, timeoutMs: number): Promise<'open' | 'refused' | 'timeout'> {
  return new Promise((resolve) => {
    const socket = new Socket();
    let settled = false;
    const done = (result: 'open' | 'refused' | 'timeout') => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done('open'));
    socket.once('timeout', () => done('timeout'));
    socket.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'ECONNREFUSED') done('refused');
      else done('timeout');
    });
    socket.connect(port, ip);
  });
}

async function resolveHostnameBounded(ip: string, timeoutMs = 800): Promise<string> {
  try {
    const names = await Promise.race([
      dns.reverse(ip),
      new Promise<string[]>((resolve) => setTimeout(() => resolve([]), timeoutMs))
    ]);
    return names[0] ?? '';
  } catch {
    return '';
  }
}

export class NetworkScannerManager {
  private readonly registry = new CaptureProcessRegistry();
  private readonly callbacks: NetworkScannerCallbacks;
  private activeSessionId: string | null = null;
  private cancelled = false;

  constructor(callbacks: NetworkScannerCallbacks) {
    this.callbacks = callbacks;
  }

  private pingSingleHost(ip: string, timeoutMs = 350): Promise<{ alive: boolean; rttMs: number | null }> {
    return new Promise((resolve) => {
      if (this.cancelled) {
        resolve({ alive: false, rttMs: null });
        return;
      }
      const child = spawn('ping.exe', ['-n', '1', '-w', String(timeoutMs), ip], {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      this.registry.register(child);

      const chunks: Buffer[] = [];
      child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk));
      child.once('error', () => resolve({ alive: false, rttMs: null }));
      child.once('close', () => {
        const text = decodeWindowsConsoleOutput(Buffer.concat(chunks));
        for (const line of text.split(/\r?\n/)) {
          const parsed = parsePingLine(line, 1, ip);
          if (parsed && parsed.status === 'reply') {
            resolve({ alive: true, rttMs: parsed.rttMs });
            return;
          }
        }
        resolve({ alive: false, rttMs: null });
      });
    });
  }

  private async readArpMap(): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    try {
      const { stdout } = await execFileAsync('arp.exe', ['-a'], {
        windowsHide: true,
        timeout: 4000,
        maxBuffer: 2 * 1024 * 1024,
        encoding: 'buffer'
      });
      for (const entry of parseArpTable(decodeWindowsConsoleOutput(stdout))) {
        if (entry.macAddress && entry.macAddress !== 'ff:ff:ff:ff:ff:ff') {
          map.set(entry.ipAddress, entry.macAddress);
        }
      }
    } catch {
      // Ignore ARP read errors; local host / non-ARP hosts still work.
    }
    return map;
  }

  private async scanPortsForHost(ip: string, ports: number[]): Promise<DiscoveredOpenPort[]> {
    if (ports.length === 0 || this.cancelled) return [];
    const open: DiscoveredOpenPort[] = [];
    const results = await Promise.all(
      ports.map(async (port) => ({
        port,
        state: await probeTcpAlive(ip, port, 450)
      }))
    );
    for (const item of results) {
      if (item.state === 'open') {
        open.push({ port: item.port, service: lookupWellKnownService(item.port) });
      }
    }
    return open.sort((a, b) => a.port - b.port);
  }

  async startScan(
    options: ScanStartOptions,
    database: AppDatabase
  ): Promise<ScanProgressSnapshot> {
    const parsed = parseScanTargetRange(options.targetRange);
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }

    if (this.activeSessionId) {
      await this.stopScan();
    }

    const sessionId = `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.activeSessionId = sessionId;
    this.cancelled = false;

    const initialProgress: ScanProgressSnapshot = {
      sessionId,
      running: true,
      targetRange: parsed.normalizedRange,
      scannedCount: 0,
      totalCount: parsed.ips.length,
      onlineCount: 0
    };

    this.callbacks.onLog?.(
      `Network scan started | session=${sessionId} | target=${parsed.normalizedRange} | hosts=${parsed.ips.length} | ports=${options.portProfile}`
    );

    // Run the scan asynchronously so the IPC invoke returns immediately with initial progress.
    void this.runScanPipeline(sessionId, parsed.ips, parsed.normalizedRange, options.portProfile, database);

    return initialProgress;
  }

  private async runScanPipeline(
    sessionId: string,
    targetIps: string[],
    normalizedRange: string,
    portProfile: ScanStartOptions['portProfile'],
    database: AppDatabase
  ): Promise<void> {
    const startedAt = new Date().toISOString();
    const localIpMap = getLocalIpv4Map();
    const portsToScan = SCAN_PROFILE_PORTS[portProfile] ?? [];
    const discoveredRaw: Array<{ ip: string; rttMs: number | null; isLocalHost: boolean }> = [];

    let scannedCount = 0;
    const totalCount = targetIps.length;
    let lastEmitAt = 0;

    const emitProgress = (force = false) => {
      if (this.activeSessionId !== sessionId) return;
      const now = Date.now();
      if (!force && now - lastEmitAt < 180) return;
      lastEmitAt = now;
      this.callbacks.onEvent({
        sessionId,
        kind: 'progress',
        progress: {
          sessionId,
          running: true,
          targetRange: normalizedRange,
          scannedCount,
          totalCount,
          onlineCount: discoveredRaw.length
        }
      });
    };

    try {
      emitProgress(true);

      // Phase A: Fast batched ICMP + fallback TCP reachability sweep (concurrency = 24)
      const concurrency = 24;
      let cursor = 0;

      const worker = async () => {
        while (cursor < targetIps.length && !this.cancelled && this.activeSessionId === sessionId) {
          const ip = targetIps[cursor];
          cursor += 1;

          const localInfo = localIpMap.get(ip);
          if (localInfo) {
            discoveredRaw.push({ ip, rttMs: 0, isLocalHost: true });
            scannedCount += 1;
            emitProgress();
            continue;
          }

          const ping = await this.pingSingleHost(ip, 350);
          if (this.cancelled || this.activeSessionId !== sessionId) return;

          if (ping.alive) {
            discoveredRaw.push({ ip, rttMs: ping.rttMs, isLocalHost: false });
          } else {
            // Fallback quick TCP probe detects firewalled Windows hosts (connect or RST = alive).
            const tcpStates = await Promise.all([
              probeTcpAlive(ip, 445, 250),
              probeTcpAlive(ip, 80, 250),
              probeTcpAlive(ip, 443, 250)
            ]);
            if (tcpStates.some((st) => st === 'open' || st === 'refused')) {
              discoveredRaw.push({ ip, rttMs: null, isLocalHost: false });
            }
          }

          scannedCount += 1;
          emitProgress();
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, targetIps.length) }, () => worker()));

      if (this.cancelled || this.activeSessionId !== sessionId) {
        this.callbacks.onEvent({ sessionId, kind: 'cancelled' });
        this.callbacks.onLog?.(`Network scan cancelled | session=${sessionId}`);
        return;
      }

      emitProgress(true);

      // Phase B: Enrich online hosts with ARP MACs, OUI vendors, reverse DNS hostnames, and optional TCP ports.
      const arpMap = await this.readArpMap();
      const previousRegistry = database.listNetworkDevices();
      const prevMap = new Map<string, boolean>();
      for (const dev of previousRegistry) {
        if (dev.mac) prevMap.set(dev.mac.toLowerCase(), true);
        prevMap.set(dev.ip, true);
      }

      const enrichedHosts: ScannedHostResult[] = [];
      for (const raw of discoveredRaw) {
        if (this.cancelled || this.activeSessionId !== sessionId) {
          this.callbacks.onEvent({ sessionId, kind: 'cancelled' });
          return;
        }
        const localInfo = localIpMap.get(raw.ip);
        const mac = localInfo?.mac || arpMap.get(raw.ip) || '';
        const vendor = mac ? lookupOuiVendor(mac) : '';
        const [hostname, openPorts] = await Promise.all([
          localInfo?.hostname ? Promise.resolve(localInfo.hostname) : resolveHostnameBounded(raw.ip),
          this.scanPortsForHost(raw.ip, portsToScan)
        ]);

        const existed = (mac ? prevMap.has(mac.toLowerCase()) : false) || prevMap.has(raw.ip);
        const result: ScannedHostResult = {
          ip: raw.ip,
          mac,
          vendor,
          hostname,
          rttMs: raw.rttMs,
          openPorts,
          isLocalHost: raw.isLocalHost,
          diffState: existed ? 'online' : 'new'
        };
        enrichedHosts.push(result);
        this.callbacks.onEvent({ sessionId, kind: 'host', host: result });
      }

      enrichedHosts.sort((a, b) => (ipv4ToInt(a.ip) ?? 0) - (ipv4ToInt(b.ip) ?? 0));

      const completedAt = new Date().toISOString();
      const scannedIpSet = new Set(targetIps);
      const diff = computeScanDiff(enrichedHosts, scannedIpSet, previousRegistry);

      database.applyScanResultsToRegistry(diff.annotatedHosts, scannedIpSet, completedAt);
      const historyRecord = database.recordScanHistory({
        startedAt,
        completedAt,
        targetRange: normalizedRange,
        hostsScanned: targetIps.length,
        hostsOnline: diff.annotatedHosts.length,
        newDevices: diff.newCount,
        missingDevices: diff.missingCount,
        results: diff.annotatedHosts
      });

      this.activeSessionId = null;
      this.callbacks.onEvent({
        sessionId,
        kind: 'complete',
        progress: {
          sessionId,
          running: false,
          targetRange: normalizedRange,
          scannedCount: totalCount,
          totalCount,
          onlineCount: diff.annotatedHosts.length
        },
        historyRecord,
        missingHosts: diff.missingHosts
      });

      this.callbacks.onLog?.(
        `Network scan completed | session=${sessionId} | scanned=${totalCount} | online=${diff.annotatedHosts.length} | new=${diff.newCount} | missing=${diff.missingCount}`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.activeSessionId = null;
      this.callbacks.onEvent({ sessionId, kind: 'error', error: message });
      this.callbacks.onLog?.(`Network scan failed | session=${sessionId} | ${message}`);
    }
  }

  async stopScan(): Promise<{ ok: boolean }> {
    if (!this.activeSessionId) return { ok: true };
    const sessionId = this.activeSessionId;
    this.cancelled = true;
    this.activeSessionId = null;
    await this.registry.terminateAll();
    this.callbacks.onEvent({ sessionId, kind: 'cancelled' });
    return { ok: true };
  }

  async shutdown(): Promise<void> {
    this.cancelled = true;
    this.activeSessionId = null;
    await this.registry.terminateAll();
  }

  shutdownSync(): void {
    this.cancelled = true;
    this.activeSessionId = null;
    this.registry.terminateAllSync();
  }
}
