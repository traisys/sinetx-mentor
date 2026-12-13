import { execFile } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
import { parseTsharkInterfaceList } from '../../../shared/captureParsers';
import type { AdapterLinkStatus, NetworkAdapterInfo } from '../../../shared/captureTypes';
import { detectCaptureEnvironment } from './environment';

const execFileAsync = promisify(execFile);

interface WindowsAdapterMeta {
  name: string;
  description: string;
  guid: string | null;
  status: string;
  linkSpeed: string | null;
  mac: string | null;
}

/**
 * Queries read-only Windows adapter metadata via PowerShell `Get-NetAdapter`
 * (no `wmic.exe`, no `-ExecutionPolicy Bypass`, bounded timeout).
 */
async function readWindowsAdapterMetadata(): Promise<WindowsAdapterMeta[]> {
  if (process.platform !== 'win32') return [];
  const script =
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ' +
    '$items = @(Get-NetAdapter -ErrorAction SilentlyContinue | Select-Object Name, InterfaceDescription, InterfaceGuid, Status, LinkSpeed, MacAddress); ' +
    '$items | ConvertTo-Json -Depth 3 -Compress';
  const encoded = Buffer.from(script, 'utf16le').toString('base64');

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: 8000, maxBuffer: 1024 * 1024 }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed: unknown = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
      .map((entry) => ({
        name: String(entry.Name ?? ''),
        description: String(entry.InterfaceDescription ?? ''),
        guid: entry.InterfaceGuid ? String(entry.InterfaceGuid).toUpperCase() : null,
        status: String(entry.Status ?? ''),
        linkSpeed: entry.LinkSpeed ? String(entry.LinkSpeed) : null,
        mac: entry.MacAddress ? String(entry.MacAddress).replace(/-/g, ':').toLowerCase() : null
      }));
  } catch {
    return [];
  }
}

function mapAdapterStatus(rawStatus: string | undefined, isLoopback: boolean): AdapterLinkStatus {
  if (isLoopback) return 'Loopback';
  const normalized = (rawStatus ?? '').toLowerCase();
  if (normalized === 'up') return 'Up';
  if (normalized === 'disconnected' || normalized === 'disabled' || normalized === 'not present') {
    return 'Disconnected';
  }
  return 'Unknown';
}

function statusSortRank(adapter: NetworkAdapterInfo): number {
  if (adapter.status === 'Up' && adapter.ipv4.length > 0) return 0;
  if (adapter.status === 'Up') return 1;
  if (adapter.status === 'Disconnected') return 2;
  if (adapter.isLoopback) return 3;
  return 4;
}

export async function listCaptureAdapters(
  customWiresharkPath = ''
): Promise<NetworkAdapterInfo[]> {
  const env = await detectCaptureEnvironment(customWiresharkPath);
  const probeExe = env.dumpcap.path ?? env.tshark.path;
  if (!probeExe) {
    return [];
  }

  const [{ stdout }, winMeta] = await Promise.all([
    execFileAsync(probeExe, ['-D'], {
      windowsHide: true,
      timeout: 8000,
      maxBuffer: 1024 * 1024
    }),
    readWindowsAdapterMetadata()
  ]);

  const parsedInterfaces = parseTsharkInterfaceList(stdout);
  const osIfaces = networkInterfaces();

  const metaByGuid = new Map<string, WindowsAdapterMeta>();
  const metaByName = new Map<string, WindowsAdapterMeta>();
  for (const meta of winMeta) {
    if (meta.guid) metaByGuid.set(meta.guid.toUpperCase(), meta);
    if (meta.name) metaByName.set(meta.name.toLowerCase(), meta);
  }

  const adapters: NetworkAdapterInfo[] = parsedInterfaces.map((item) => {
    const meta =
      (item.guid ? metaByGuid.get(item.guid.toUpperCase()) : undefined) ??
      metaByName.get(item.friendlyName.toLowerCase());

    const resolvedName = meta?.name || item.friendlyName;
    const osEntries = osIfaces[resolvedName] ?? osIfaces[item.friendlyName] ?? [];

    const ipv4: string[] = [];
    const ipv6: string[] = [];
    let osMac: string | null = null;
    for (const entry of osEntries) {
      if (entry.family === 'IPv4' && !ipv4.includes(entry.address)) {
        ipv4.push(entry.address);
      } else if (entry.family === 'IPv6' && !ipv6.includes(entry.address)) {
        ipv6.push(entry.address);
      }
      if (!osMac && entry.mac && entry.mac !== '00:00:00:00:00:00') {
        osMac = entry.mac.toLowerCase();
      }
    }

    const status = mapAdapterStatus(meta?.status, item.isLoopback);

    return {
      id: item.id,
      captureIndex: item.captureIndex,
      name: item.id,
      friendlyName: resolvedName,
      description: meta?.description || (item.isLoopback ? 'Npcap Loopback Adapter' : item.friendlyName),
      ipv4,
      ipv6,
      mac: meta?.mac ?? osMac,
      status,
      linkSpeed: meta?.linkSpeed ?? null,
      isLoopback: item.isLoopback
    };
  });

  adapters.sort((a, b) => {
    const rankDiff = statusSortRank(a) - statusSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.captureIndex - b.captureIndex;
  });

  return adapters;
}
