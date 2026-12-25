import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  LiveCheckMetricChip,
  LiveCheckSection,
  SubsystemLiveCheckKind,
  SubsystemLiveCheckSnapshot
} from '../../../shared/windowsArchitectureTypes';

const execFileAsync = promisify(execFile);
const PROBE_TIMEOUT_MS = 15_000;

const BOOT_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$bios = Get-CimInstance Win32_BIOS
$os = Get-CimInstance Win32_OperatingSystem
$sysPart = Get-Partition -DriveLetter ($env:SystemDrive.TrimEnd(':'))
$sysDisk = if ($sysPart) { Get-Disk -Number $sysPart.DiskNumber } else { $null }
$efiCount = @(Get-Partition | Where-Object { $_.Type -eq 'System' }).Count
$recCount = @(Get-Partition | Where-Object { $_.Type -eq 'Recovery' }).Count
$fwType = if ($env:firmware_type) { $env:firmware_type } elseif ($efiCount -gt 0 -or ($sysDisk -and $sysDisk.PartitionStyle -eq 'GPT')) { 'UEFI' } else { 'Legacy/Unknown' }
$secureBoot = 'Unknown'
try {
  $sb = Confirm-SecureBootUEFI -ErrorAction Stop
  $secureBoot = if ($sb) { 'Enabled' } else { 'Disabled' }
} catch {
  $secureBoot = 'Unavailable'
}
$uptimeHours = if ($os -and $os.LastBootUpTime) { [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours, 1) } else { 0 }

$diskStyle = if ($sysDisk) { [string]$sysDisk.PartitionStyle } else { 'Unknown' }
$diskName = if ($sysDisk) { [string]$sysDisk.FriendlyName } else { 'Unknown' }
$lastBootStr = if ($os -and $os.LastBootUpTime) { $os.LastBootUpTime.ToString('yyyy-MM-dd HH:mm') } else { 'Unknown' }
$osBuildStr = if ($os) { "$($os.Version) (Build $($os.BuildNumber))" } else { 'Unknown' }

[PSCustomObject]@{
  firmwareType = [string]$fwType
  secureBoot = [string]$secureBoot
  biosVendor = [string]$bios.Manufacturer
  biosVersion = [string]$bios.SMBIOSBIOSVersion
  systemDiskStyle = $diskStyle
  systemDiskName = $diskName
  efiPartitions = [int]$efiCount
  recoveryPartitions = [int]$recCount
  lastBoot = $lastBootStr
  uptimeHours = [double]$uptimeHours
  osBuild = $osBuildStr
} | ConvertTo-Json -Depth 3 -Compress
`;

const SERVICES_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$allSvcs = @(Get-CimInstance Win32_Service)
$runningCount = @($allSvcs | Where-Object { $_.State -eq 'Running' }).Count
$autoStopped = @($allSvcs | Where-Object { $_.StartMode -eq 'Auto' -and $_.State -ne 'Running' }).Count
$svchostCount = @(Get-Process svchost -ErrorAction SilentlyContinue).Count

$coreNames = @('EventLog','RpcSs','Dnscache','Dhcp','BFE','MpsSvc','wuauserv')
$core = @(Get-Service -Name $coreNames -ErrorAction SilentlyContinue | ForEach-Object {
  [PSCustomObject]@{ name = [string]$_.Name; status = [string]$_.Status }
})

$scmErrCount = @(Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'; Level=1,2} -MaxEvents 20 -ErrorAction SilentlyContinue).Count

[PSCustomObject]@{
  totalServices = [int]$allSvcs.Count
  runningCount = [int]$runningCount
  autoStoppedCount = [int]$autoStopped
  svchostProcessCount = [int]$svchostCount
  recentScmErrors = [int]$scmErrCount
  coreServices = $core
} | ConvertTo-Json -Depth 4 -Compress
`;

const NETWORKING_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$adapters = @(Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 4 | ForEach-Object {
  [PSCustomObject]@{ name = [string]$_.Name; speed = [string]$_.LinkSpeed; desc = [string]$_.InterfaceDescription }
})

$ips = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.AddressState -eq 'Preferred' } | Select-Object -First 4 | ForEach-Object {
  [PSCustomObject]@{ alias = [string]$_.InterfaceAlias; ip = "$($_.IPAddress)/$($_.PrefixLength)" }
})

$gw = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 2 | ForEach-Object {
  [PSCustomObject]@{ alias = [string]$_.InterfaceAlias; nextHop = [string]$_.NextHop }
})

$dns = @(Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses.Count -gt 0 } | Select-Object -First 3 | ForEach-Object {
  [PSCustomObject]@{ alias = [string]$_.InterfaceAlias; servers = ($_.ServerAddresses -join ', ') }
})

$arpCount = @(Get-NetNeighbor -AddressFamily IPv4 | Where-Object { $_.State -in 'Reachable','Stale' }).Count
$tcpEst = @(Get-NetTCPConnection -State Established).Count
$tcpListen = @(Get-NetTCPConnection -State Listen).Count

[PSCustomObject]@{
  adapters = $adapters
  ips = $ips
  gateways = $gw
  dns = $dns
  arpEntries = [int]$arpCount
  tcpEstablished = [int]$tcpEst
  tcpListen = [int]$tcpListen
} | ConvertTo-Json -Depth 4 -Compress
`;

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

async function execEncodedJson(script: string): Promise<Record<string, unknown>> {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    {
      timeout: PROBE_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 2 * 1024 * 1024
    }
  );
  const trimmed = stdout.trim();
  const idx = trimmed.indexOf('{');
  if (idx < 0) throw new Error('Read-only probe returned no JSON payload.');
  return JSON.parse(trimmed.slice(idx)) as Record<string, unknown>;
}

export async function runSubsystemLiveCheck(
  kind: SubsystemLiveCheckKind
): Promise<SubsystemLiveCheckSnapshot> {
  const startedAt = Date.now();
  const collectedAt = new Date().toISOString();

  try {
    if (kind === 'boot') {
      const p = await execEncodedJson(BOOT_PROBE_SCRIPT);
      const firmwareType = String(p.firmwareType ?? 'Unknown');
      const secureBoot = String(p.secureBoot ?? 'Unknown');
      const diskStyle = String(p.systemDiskStyle ?? 'Unknown');
      const efiCount = Number(p.efiPartitions ?? 0);
      const recCount = Number(p.recoveryPartitions ?? 0);
      const lastBoot = String(p.lastBoot ?? 'Unknown');
      const uptimeHours = Number(p.uptimeHours ?? 0);
      const osBuild = String(p.osBuild ?? 'Unknown');

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'Firmware & Boot Mode', ru: 'Прошивка и режим загрузки' },
          items: [
            { label: `Mode: ${firmwareType}`, tone: firmwareType === 'UEFI' ? 'success' : 'warning' },
            { label: `Secure Boot: ${secureBoot}`, tone: secureBoot === 'Enabled' ? 'success' : 'default' },
            { label: `Disk: ${diskStyle}`, tone: diskStyle === 'GPT' ? 'primary' : 'warning' }
          ]
        },
        {
          title: { en: 'Boot Partitions & Kernel Uptime', ru: 'Разделы загрузки и Uptime ядра' },
          items: [
            { label: `EFI (ESP): ${efiCount}`, tone: efiCount > 0 ? 'success' : 'warning' },
            { label: `Recovery (WinRE): ${recCount}`, tone: recCount > 0 ? 'success' : 'warning' },
            { label: `Last Boot: ${lastBoot} (${uptimeHours}h)`, tone: 'secondary' }
          ]
        }
      ];

      const rawSummaryText = [
        '--- Boot & Recovery Live Check (Read-Only) ---',
        `Firmware: ${firmwareType} | Secure Boot: ${secureBoot} | BIOS: ${String(p.biosVendor ?? '')} ${String(p.biosVersion ?? '')}`,
        `System Disk: ${String(p.systemDiskName ?? '')} (${diskStyle}) | EFI Partitions: ${efiCount} | Recovery Partitions: ${recCount}`,
        `OS Kernel: ${osBuild} | Last Boot: ${lastBoot} (Uptime: ${uptimeHours} h)`
      ].join('\n');

      return {
        ok: true,
        kind,
        collectedAt,
        durationMs: Date.now() - startedAt,
        sections,
        rawSummaryText
      };
    }

    if (kind === 'services') {
      const p = await execEncodedJson(SERVICES_PROBE_SCRIPT);
      const totalServices = Number(p.totalServices ?? 0);
      const runningCount = Number(p.runningCount ?? 0);
      const autoStoppedCount = Number(p.autoStoppedCount ?? 0);
      const svchostCount = Number(p.svchostProcessCount ?? 0);
      const recentScmErrors = Number(p.recentScmErrors ?? 0);
      const coreServices = toArray(
        p.coreServices as Array<{ name: string; status: string }> | undefined
      );

      const coreChips: LiveCheckMetricChip[] = coreServices.map((s) => ({
        label: `${s.name}: ${s.status}`,
        tone: s.status.toLowerCase() === 'running' ? 'success' : 'warning'
      }));

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'SCM & svchost Overview', ru: 'Сводка SCM и svchost.exe' },
          items: [
            { label: `Running: ${runningCount} / ${totalServices}`, tone: 'primary' },
            { label: `svchost.exe processes: ${svchostCount}`, tone: 'secondary' },
            {
              label: `Auto-Stopped: ${autoStoppedCount}`,
              tone: autoStoppedCount > 5 ? 'warning' : 'default'
            },
            {
              label: `SCM Errors (last 20): ${recentScmErrors}`,
              tone: recentScmErrors > 0 ? 'warning' : 'success'
            }
          ]
        },
        {
          title: { en: 'Core Infrastructure Services', ru: 'Ключевые системные службы' },
          items: coreChips
        }
      ];

      const rawSummaryText = [
        '--- System Services & svchost Live Check (Read-Only) ---',
        `Services: Running=${runningCount} / Total=${totalServices} | Auto-Stopped=${autoStoppedCount} | svchost.exe processes=${svchostCount}`,
        `Recent SCM Errors (System Log): ${recentScmErrors}`,
        `Core Services: ${coreServices.map((s) => `${s.name}=${s.status}`).join(', ')}`
      ].join('\n');

      return {
        ok: true,
        kind,
        collectedAt,
        durationMs: Date.now() - startedAt,
        sections,
        rawSummaryText
      };
    }

    // kind === 'networking'
    const p = await execEncodedJson(NETWORKING_PROBE_SCRIPT);
    const adapters = toArray(p.adapters as Array<{ name: string; speed: string }> | undefined);
    const ips = toArray(p.ips as Array<{ alias: string; ip: string }> | undefined);
    const gateways = toArray(p.gateways as Array<{ alias: string; nextHop: string }> | undefined);
    const dns = toArray(p.dns as Array<{ alias: string; servers: string }> | undefined);
    const arpEntries = Number(p.arpEntries ?? 0);
    const tcpEstablished = Number(p.tcpEstablished ?? 0);
    const tcpListen = Number(p.tcpListen ?? 0);

    const sections: LiveCheckSection[] = [
      {
        title: { en: 'Active Adapters & IPv4', ru: 'Активные адаптеры и IPv4' },
        items: [
          ...adapters.map((a) => ({
            label: `${a.name} (${a.speed})`,
            tone: 'success' as const
          })),
          ...ips.map((i) => ({
            label: `${i.alias}: ${i.ip}`,
            tone: 'primary' as const
          }))
        ]
      },
      {
        title: { en: 'Gateway, DNS & Socket Counters', ru: 'Шлюз, DNS и счётчики сокетов' },
        items: [
          ...(gateways.length > 0
            ? gateways.map((g) => ({
                label: `GW (${g.alias}): ${g.nextHop}`,
                tone: 'secondary' as const
              }))
            : [{ label: 'Default Gateway: None', tone: 'warning' as const }]),
          ...dns.slice(0, 2).map((d) => ({
            label: `DNS (${d.alias}): ${d.servers}`,
            tone: 'default' as const
          })),
          { label: `TCP Est: ${tcpEstablished} · Listen: ${tcpListen}`, tone: 'primary' },
          { label: `ARP Cache: ${arpEntries}`, tone: 'default' }
        ]
      }
    ];

    const rawSummaryText = [
      '--- Windows Networking Stack Live Check (Read-Only) ---',
      `Up Adapters: ${adapters.map((a) => `${a.name} (${a.speed})`).join(', ') || 'none'}`,
      `IPv4: ${ips.map((i) => `${i.alias}=${i.ip}`).join(', ') || 'none'}`,
      `Default Gateway: ${gateways.map((g) => `${g.alias}->${g.nextHop}`).join(', ') || 'none'}`,
      `DNS Servers: ${dns.map((d) => `${d.alias}=[${d.servers}]`).join('; ') || 'none'}`,
      `TCP Sockets: Established=${tcpEstablished}, Listen=${tcpListen} | ARP Neighbors=${arpEntries}`
    ].join('\n');

    return {
      ok: true,
      kind,
      collectedAt,
      durationMs: Date.now() - startedAt,
      sections,
      rawSummaryText
    };
  } catch (error) {
    return {
      ok: false,
      kind,
      collectedAt,
      durationMs: Date.now() - startedAt,
      sections: [],
      rawSummaryText: '',
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
