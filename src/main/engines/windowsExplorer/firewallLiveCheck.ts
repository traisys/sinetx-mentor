import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  FirewallLiveCheckSnapshot,
  FirewallProfileStatusItem,
  FirewallServiceStatusItem,
  NetworkConnectionProfileItem
} from '../../../shared/windowsArchitectureTypes';

const execFileAsync = promisify(execFile);
const LIVE_CHECK_TIMEOUT_MS = 15_000;

/**
 * Strictly read-only, predefined PowerShell probe for Windows Firewall Level 4 Live Check.
 * Never accepts arbitrary user input; uses -NoProfile -NonInteractive -EncodedCommand (UTF-8).
 */
const FIREWALL_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$svcs = @(Get-Service MpsSvc,BFE | ForEach-Object {
  [PSCustomObject]@{
    name = [string]$_.Name
    displayName = [string]$_.DisplayName
    status = [string]$_.Status
    startType = [string]$_.StartType
  }
})

$profiles = @(Get-NetFirewallProfile | ForEach-Object {
  [PSCustomObject]@{
    name = [string]$_.Name
    enabled = [bool]$_.Enabled
    defaultInboundAction = [string]$_.DefaultInboundAction
    defaultOutboundAction = [string]$_.DefaultOutboundAction
  }
})

$connProfiles = @(Get-NetConnectionProfile | ForEach-Object {
  [PSCustomObject]@{
    interfaceAlias = [string]$_.InterfaceAlias
    name = [string]$_.Name
    networkCategory = [string]$_.NetworkCategory
  }
})

$inAllow = @(Get-NetFirewallRule -Direction Inbound -Enabled True -Action Allow).Count
$inBlock = @(Get-NetFirewallRule -Direction Inbound -Enabled True -Action Block).Count
$listenTcp = @(Get-NetTCPConnection -State Listen).Count

$payload = [PSCustomObject]@{
  services = $svcs
  profiles = $profiles
  connectionProfiles = $connProfiles
  enabledInboundAllowCount = [int]$inAllow
  enabledInboundBlockCount = [int]$inBlock
  listeningTcpCount = [int]$listenTcp
}

$payload | ConvertTo-Json -Depth 4 -Compress
`;

function buildSummaryText(data: {
  services: FirewallServiceStatusItem[];
  profiles: FirewallProfileStatusItem[];
  connectionProfiles: NetworkConnectionProfileItem[];
  enabledInboundAllowCount: number;
  enabledInboundBlockCount: number;
  listeningTcpCount: number;
}): string {
  const lines: string[] = [];
  lines.push('--- Windows Firewall Live Check (Read-Only) ---');
  lines.push(
    'Services: ' +
      (data.services.length > 0
        ? data.services.map((s) => `${s.name}=${s.status} (${s.startType})`).join(', ')
        : 'none detected')
  );
  lines.push(
    'Firewall Profiles: ' +
      (data.profiles.length > 0
        ? data.profiles
            .map(
              (p) =>
                `${p.name}: Enabled=${p.enabled}, In=${p.defaultInboundAction}, Out=${p.defaultOutboundAction}`
            )
            .join(' | ')
        : 'none detected')
  );
  lines.push(
    'Active Network Interfaces: ' +
      (data.connectionProfiles.length > 0
        ? data.connectionProfiles
            .map((c) => `${c.interfaceAlias} (${c.name}) => ${c.networkCategory}`)
            .join(', ')
        : 'none active')
  );
  lines.push(
    `Enabled Inbound Rules: Allow=${data.enabledInboundAllowCount}, Block=${data.enabledInboundBlockCount}`
  );
  lines.push(`Listening TCP Sockets: ${data.listeningTcpCount}`);
  return lines.join('\n');
}

export async function runFirewallLiveCheck(): Promise<FirewallLiveCheckSnapshot> {
  const startedAt = Date.now();
  const collectedAt = new Date().toISOString();
  const encoded = Buffer.from(FIREWALL_PROBE_SCRIPT, 'utf16le').toString('base64');

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      {
        timeout: LIVE_CHECK_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024
      }
    );

    const trimmed = stdout.trim();
    const jsonStart = trimmed.indexOf('{');
    if (jsonStart < 0) {
      throw new Error('PowerShell probe returned no JSON payload.');
    }
    const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
      services?: FirewallServiceStatusItem | FirewallServiceStatusItem[];
      profiles?: FirewallProfileStatusItem | FirewallProfileStatusItem[];
      connectionProfiles?: NetworkConnectionProfileItem | NetworkConnectionProfileItem[];
      enabledInboundAllowCount?: number;
      enabledInboundBlockCount?: number;
      listeningTcpCount?: number;
    };

    const toArray = <T>(val: T | T[] | undefined | null): T[] => {
      if (!val) return [];
      return Array.isArray(val) ? val : [val];
    };

    const services = toArray(parsed.services);
    const profiles = toArray(parsed.profiles);
    const connectionProfiles = toArray(parsed.connectionProfiles);
    const enabledInboundAllowCount = Number(parsed.enabledInboundAllowCount ?? 0);
    const enabledInboundBlockCount = Number(parsed.enabledInboundBlockCount ?? 0);
    const listeningTcpCount = Number(parsed.listeningTcpCount ?? 0);

    return {
      ok: true,
      collectedAt,
      durationMs: Date.now() - startedAt,
      services,
      profiles,
      connectionProfiles,
      enabledInboundAllowCount,
      enabledInboundBlockCount,
      listeningTcpCount,
      rawSummaryText: buildSummaryText({
        services,
        profiles,
        connectionProfiles,
        enabledInboundAllowCount,
        enabledInboundBlockCount,
        listeningTcpCount
      })
    };
  } catch (error) {
    return {
      ok: false,
      collectedAt,
      durationMs: Date.now() - startedAt,
      services: [],
      profiles: [],
      connectionProfiles: [],
      enabledInboundAllowCount: 0,
      enabledInboundBlockCount: 0,
      listeningTcpCount: 0,
      rawSummaryText: '',
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
