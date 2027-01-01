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

const MEMORY_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$os = Get-CimInstance Win32_OperatingSystem
$perf = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
$pf = @(Get-CimInstance Win32_PageFileUsage)

$totalRamGb = if ($os) { [math]::Round($os.TotalVisibleMemorySize / 1MB, 2) } else { 0 }
$freeRamGb = if ($os) { [math]::Round($os.FreePhysicalMemory / 1MB, 2) } else { 0 }
$usedRamGb = [math]::Round($totalRamGb - $freeRamGb, 2)
$ramPct = if ($totalRamGb -gt 0) { [math]::Round(($usedRamGb / $totalRamGb) * 100, 0) } else { 0 }

$commitGb = if ($perf) { [math]::Round($perf.CommittedBytes / 1GB, 2) } else { 0 }
$commitLimGb = if ($perf) { [math]::Round($perf.CommitLimit / 1GB, 2) } else { 0 }
$commitPct = if ($perf) { [int]$perf.PercentCommittedBytesInUse } else { 0 }
$availMb = if ($perf) { [int]$perf.AvailableMBytes } else { 0 }

$pfAllocMb = ($pf | Measure-Object -Property AllocatedBaseSize -Sum).Sum
$pfUsedMb = ($pf | Measure-Object -Property CurrentUsage -Sum).Sum
if (-not $pfAllocMb) { $pfAllocMb = 0 }
if (-not $pfUsedMb) { $pfUsedMb = 0 }

$top = @(Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 4 | ForEach-Object {
  [PSCustomObject]@{ name = [string]$_.Name; mb = [math]::Round($_.WorkingSet64 / 1MB, 0) }
})

[PSCustomObject]@{
  totalRamGb = [double]$totalRamGb
  usedRamGb = [double]$usedRamGb
  freeRamGb = [double]$freeRamGb
  ramPct = [int]$ramPct
  availMb = [int]$availMb
  commitGb = [double]$commitGb
  commitLimGb = [double]$commitLimGb
  commitPct = [int]$commitPct
  pfAllocMb = [int]$pfAllocMb
  pfUsedMb = [int]$pfUsedMb
  topProcs = $top
} | ConvertTo-Json -Depth 4 -Compress
`;

const STORAGE_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$disks = @(Get-PhysicalDisk | Select-Object -First 6 | ForEach-Object {
  $gb = [math]::Round($_.Size / 1GB, 0)
  [PSCustomObject]@{
    name = [string]$_.FriendlyName
    media = [string]$_.MediaType
    bus = [string]$_.BusType
    health = [string]$_.HealthStatus
    sizeGb = [int]$gb
  }
})

$vols = @(Get-Volume | Where-Object { $_.DriveLetter } | Sort-Object DriveLetter | ForEach-Object {
  $freeGb = [math]::Round($_.SizeRemaining / 1GB, 1)
  $totGb = [math]::Round($_.Size / 1GB, 1)
  [PSCustomObject]@{
    letter = [string]$_.DriveLetter
    fs = [string]$_.FileSystem
    health = [string]$_.HealthStatus
    freeGb = [double]$freeGb
    totalGb = [double]$totGb
  }
})

$drvNames = @('ntfs','fltmgr','volmgr','WdFilter')
$drvs = @(Get-CimInstance Win32_SystemDriver | Where-Object { $drvNames -contains $_.Name } | ForEach-Object {
  [PSCustomObject]@{ name = [string]$_.Name; state = [string]$_.State }
})

[PSCustomObject]@{
  disks = $disks
  volumes = $vols
  drivers = $drvs
} | ConvertTo-Json -Depth 4 -Compress
`;

const REGISTRY_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$cv = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'
$sel = Get-ItemProperty 'HKLM:\\SYSTEM\\Select'
$uac = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'
$hivesProp = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\hivelist').PSObject.Properties | Where-Object { $_.Name -like '\\REGISTRY*' }
$hiveCount = @($hivesProp).Count

$ntuser = Get-Item -Force "$env:USERPROFILE\\NTUSER.DAT" -ErrorAction SilentlyContinue
$ntuserMb = if ($ntuser) { [math]::Round($ntuser.Length / 1MB, 2) } else { 0 }

$productName = if ($cv) { [string]$cv.ProductName } else { 'Windows' }
$displayVer = if ($cv -and $cv.DisplayVersion) { [string]$cv.DisplayVersion } else { '' }
$buildStr = if ($cv) { "$($cv.CurrentBuild).$($cv.UBR)" } else { 'Unknown' }
$curCs = if ($sel) { [int]$sel.Current } else { 1 }
$uacOn = if ($uac) { [int]$uac.EnableLUA -eq 1 } else { $true }

[PSCustomObject]@{
  productName = $productName
  displayVersion = $displayVer
  build = $buildStr
  currentControlSet = $curCs
  mountedHives = [int]$hiveCount
  ntuserMb = [double]$ntuserMb
  uacEnabled = [bool]$uacOn
} | ConvertTo-Json -Depth 3 -Compress
`;

const SECURITY_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$cs = Get-CimInstance Win32_ComputerSystem
$uac = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($id)
$isElevated = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$lsass = Get-Process lsass -ErrorAction SilentlyContinue

$userName = if ($id) { [string]$id.Name } else { "$env:USERDOMAIN\\$env:USERNAME" }
$userSid = if ($id -and $id.User) { [string]$id.User.Value } else { 'Unknown' }
$partOfDomain = if ($cs) { [bool]$cs.PartOfDomain } else { $false }
$domainName = if ($cs) { [string]$cs.Domain } else { [string]$env:USERDOMAIN }
$uacEnabled = if ($uac) { [int]$uac.EnableLUA -eq 1 } else { $true }
$lsassRunning = [bool]($null -ne $lsass)
$groupCount = if ($id -and $id.Groups) { [int]$id.Groups.Count } else { 0 }

[PSCustomObject]@{
  userName = $userName
  userSid = $userSid
  partOfDomain = $partOfDomain
  domainName = $domainName
  isElevated = [bool]$isElevated
  uacEnabled = $uacEnabled
  lsassRunning = $lsassRunning
  groupCount = $groupCount
} | ConvertTo-Json -Depth 3 -Compress
`;

const EVENTLOG_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$svc = Get-Service EventLog
$logs = @(Get-WinEvent -ListLog System,Application | ForEach-Object {
  $mb = [math]::Round($_.FileSize / 1MB, 2)
  [PSCustomObject]@{ name = [string]$_.LogName; records = [int]$_.RecordCount; sizeMb = [double]$mb }
})

$since = (Get-Date).AddHours(-24)
$errs = @(Get-WinEvent -FilterHashtable @{LogName='System','Application'; Level=1,2; StartTime=$since} -MaxEvents 100 -ErrorAction SilentlyContinue)
$topProviders = @($errs | Group-Object ProviderName | Sort-Object Count -Descending | Select-Object -First 3 | ForEach-Object {
  [PSCustomObject]@{ provider = [string]$_.Name; count = [int]$_.Count }
})

$svcStatus = if ($svc) { [string]$svc.Status } else { 'Unknown' }

[PSCustomObject]@{
  serviceStatus = $svcStatus
  logs = $logs
  errors24h = [int]$errs.Count
  topProviders = $topProviders
} | ConvertTo-Json -Depth 4 -Compress
`;

const UPDATES_PROBE_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$svcs = @(Get-Service wuauserv,TrustedInstaller,BITS -ErrorAction SilentlyContinue | ForEach-Object {
  [PSCustomObject]@{ name = [string]$_.Name; status = [string]$_.Status; startType = [string]$_.StartType }
})

$hotfixes = @(Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 4 | ForEach-Object {
  $dt = if ($_.InstalledOn) { $_.InstalledOn.ToString('yyyy-MM-dd') } else { 'Unknown' }
  [PSCustomObject]@{ id = [string]$_.HotFixID; desc = [string]$_.Description; date = $dt }
})

$cbsPending = Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending'
$wuPending = Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'

[PSCustomObject]@{
  services = $svcs
  hotfixes = $hotfixes
  rebootPending = [bool]($cbsPending -or $wuPending)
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

    if (kind === 'memory') {
      const p = await execEncodedJson(MEMORY_PROBE_SCRIPT);
      const totalRamGb = Number(p.totalRamGb ?? 0);
      const usedRamGb = Number(p.usedRamGb ?? 0);
      const ramPct = Number(p.ramPct ?? 0);
      const commitGb = Number(p.commitGb ?? 0);
      const commitLimGb = Number(p.commitLimGb ?? 0);
      const commitPct = Number(p.commitPct ?? 0);
      const pfAllocMb = Number(p.pfAllocMb ?? 0);
      const pfUsedMb = Number(p.pfUsedMb ?? 0);
      const topProcs = toArray(p.topProcs as Array<{ name: string; mb: number }> | undefined);

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'RAM, Commit & Pagefile', ru: 'RAM, Commit и файл подкачки' },
          items: [
            {
              label: `RAM: ${usedRamGb} / ${totalRamGb} GB (${ramPct}%)`,
              tone: ramPct >= 88 ? 'warning' : 'primary'
            },
            {
              label: `Commit: ${commitGb} / ${commitLimGb} GB (${commitPct}%)`,
              tone: commitPct >= 85 ? 'warning' : 'success'
            },
            {
              label: `Pagefile: ${pfUsedMb} / ${pfAllocMb} MB`,
              tone: 'secondary'
            }
          ]
        },
        {
          title: { en: 'Top Processes (Working Set)', ru: 'Топ процессов по Working Set' },
          items: topProcs.map((pr) => ({
            label: `${pr.name}: ${pr.mb} MB`,
            tone: 'default' as const
          }))
        }
      ];

      const rawSummaryText = [
        '--- Memory Management Live Check (Read-Only) ---',
        `Physical RAM: ${usedRamGb} GB used / ${totalRamGb} GB total (${ramPct}%) | Available: ${Number(p.availMb ?? 0)} MB`,
        `Commit Charge: ${commitGb} GB / Commit Limit: ${commitLimGb} GB (${commitPct}%)`,
        `Pagefile: ${pfUsedMb} MB used / ${pfAllocMb} MB allocated`,
        `Top Working Set Processes: ${topProcs.map((pr) => `${pr.name}=${pr.mb}MB`).join(', ')}`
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

    if (kind === 'storage') {
      const p = await execEncodedJson(STORAGE_PROBE_SCRIPT);
      const disks = toArray(
        p.disks as
          | Array<{ name: string; media: string; bus: string; health: string; sizeGb: number }>
          | undefined
      );
      const volumes = toArray(
        p.volumes as
          | Array<{ letter: string; fs: string; health: string; freeGb: number; totalGb: number }>
          | undefined
      );
      const drivers = toArray(p.drivers as Array<{ name: string; state: string }> | undefined);

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'Physical Disks & Bus', ru: 'Физические диски и шина' },
          items: disks.map((d) => ({
            label: `${d.name} (${d.media}/${d.bus}, ${d.sizeGb} GB · ${d.health})`,
            tone: d.health.toLowerCase() === 'healthy' ? 'success' : 'warning'
          }))
        },
        {
          title: { en: 'Mounted Volumes & Core Drivers', ru: 'Смонтированные тома и драйверы' },
          items: [
            ...volumes.map((v) => ({
              label: `${v.letter}:\\ (${v.fs}) ${v.freeGb}/${v.totalGb} GB free`,
              tone:
                v.totalGb > 0 && v.freeGb / v.totalGb < 0.08
                  ? ('warning' as const)
                  : ('primary' as const)
            })),
            ...drivers.map((dr) => ({
              label: `${dr.name}: ${dr.state}`,
              tone: dr.state.toLowerCase() === 'running' ? ('success' as const) : ('default' as const)
            }))
          ]
        }
      ];

      const rawSummaryText = [
        '--- Storage & NTFS Live Check (Read-Only) ---',
        `Physical Disks: ${disks.map((d) => `${d.name} [${d.media}/${d.bus}, ${d.sizeGb}GB, ${d.health}]`).join('; ') || 'none'}`,
        `Mounted Volumes: ${volumes.map((v) => `${v.letter}:\\ (${v.fs}, ${v.freeGb}/${v.totalGb}GB free, ${v.health})`).join('; ') || 'none'}`,
        `Storage Kernel Drivers: ${drivers.map((dr) => `${dr.name}=${dr.state}`).join(', ')}`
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

    if (kind === 'registry') {
      const p = await execEncodedJson(REGISTRY_PROBE_SCRIPT);
      const productName = String(p.productName ?? 'Windows');
      const displayVersion = String(p.displayVersion ?? '');
      const build = String(p.build ?? 'Unknown');
      const currentControlSet = Number(p.currentControlSet ?? 1);
      const mountedHives = Number(p.mountedHives ?? 0);
      const ntuserMb = Number(p.ntuserMb ?? 0);
      const uacEnabled = Boolean(p.uacEnabled);

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'Kernel Hives & ControlSet', ru: 'Кусты ядра и ControlSet' },
          items: [
            { label: `Mounted Hives: ${mountedHives}`, tone: 'primary' },
            { label: `Active ControlSet: 00${currentControlSet}`, tone: 'secondary' },
            { label: `NTUSER.DAT: ${ntuserMb} MB`, tone: 'default' }
          ]
        },
        {
          title: { en: 'Observed Registry Metadata', ru: 'Метаданные ОС из реестра' },
          items: [
            {
              label: `${productName}${displayVersion ? ` ${displayVersion}` : ''} (${build})`,
              tone: 'primary'
            },
            {
              label: `UAC (EnableLUA): ${uacEnabled ? 'Enabled' : 'Disabled'}`,
              tone: uacEnabled ? 'success' : 'warning'
            }
          ]
        }
      ];

      const rawSummaryText = [
        '--- Registry Hives Live Check (Read-Only) ---',
        `OS (HKLM\\SOFTWARE): ${productName} ${displayVersion} (Build ${build})`,
        `Mounted Kernel Hives (Control\\hivelist): ${mountedHives} | Active ControlSet: 00${currentControlSet}`,
        `Current User Hive (NTUSER.DAT): ${ntuserMb} MB | UAC EnableLUA=${uacEnabled ? 1 : 0}`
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

    if (kind === 'security') {
      const p = await execEncodedJson(SECURITY_PROBE_SCRIPT);
      const userName = String(p.userName ?? 'Unknown');
      const userSid = String(p.userSid ?? 'Unknown');
      const partOfDomain = Boolean(p.partOfDomain);
      const domainName = String(p.domainName ?? '');
      const isElevated = Boolean(p.isElevated);
      const uacEnabled = Boolean(p.uacEnabled);
      const lsassRunning = Boolean(p.lsassRunning);
      const groupCount = Number(p.groupCount ?? 0);

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'Current Access Token & Authority', ru: 'Текущий Access Token и подсистема' },
          items: [
            { label: `User: ${userName}`, tone: 'primary' },
            {
              label: partOfDomain ? `Domain: ${domainName}` : `Workgroup: ${domainName}`,
              tone: 'secondary'
            },
            { label: `Token Groups: ${groupCount}`, tone: 'default' }
          ]
        },
        {
          title: { en: 'LSASS, Elevation & UAC', ru: 'LSASS, уровень прав и UAC' },
          items: [
            {
              label: `LSASS: ${lsassRunning ? 'Running' : 'Not Detected'}`,
              tone: lsassRunning ? 'success' : 'warning'
            },
            {
              label: `Session: ${isElevated ? 'Elevated (High)' : 'Standard (Medium)'}`,
              tone: isElevated ? 'warning' : 'success'
            },
            {
              label: `UAC (EnableLUA): ${uacEnabled ? 'Enabled' : 'Disabled'}`,
              tone: uacEnabled ? 'success' : 'warning'
            }
          ]
        }
      ];

      const rawSummaryText = [
        '--- Security (LSASS / Token / UAC) Live Check (Read-Only) ---',
        `Identity: ${userName} | SID: ${userSid} | Token Groups: ${groupCount}`,
        `Scope: ${partOfDomain ? 'Active Directory Domain' : 'Workgroup'} (${domainName})`,
        `LSASS Running: ${lsassRunning} | Session Elevation: ${isElevated ? 'High (Elevated)' : 'Medium (Standard)'} | UAC EnableLUA=${uacEnabled ? 1 : 0}`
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

    if (kind === 'eventlog') {
      const p = await execEncodedJson(EVENTLOG_PROBE_SCRIPT);
      const serviceStatus = String(p.serviceStatus ?? 'Unknown');
      const logs = toArray(
        p.logs as Array<{ name: string; records: number; sizeMb: number }> | undefined
      );
      const errors24h = Number(p.errors24h ?? 0);
      const topProviders = toArray(
        p.topProviders as Array<{ provider: string; count: number }> | undefined
      );

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'EventLog Service & Channels', ru: 'Служба EventLog и каналы' },
          items: [
            {
              label: `EventLog: ${serviceStatus}`,
              tone: serviceStatus.toLowerCase() === 'running' ? 'success' : 'error'
            },
            ...logs.map((l) => ({
              label: `${l.name}: ${l.records.toLocaleString()} rec (${l.sizeMb} MB)`,
              tone: 'primary' as const
            }))
          ]
        },
        {
          title: { en: 'Last 24h Critical/Error Summary', ru: 'Ошибки (Critical/Error) за 24ч' },
          items: [
            {
              label: `Errors (24h): ${errors24h}`,
              tone: errors24h === 0 ? 'success' : errors24h > 15 ? 'warning' : 'secondary'
            },
            ...topProviders.map((tp) => ({
              label: `${tp.provider}: ${tp.count}`,
              tone: 'default' as const
            }))
          ]
        }
      ];

      const rawSummaryText = [
        '--- Event Logging & ETW Live Check (Read-Only) ---',
        `EventLog Service: ${serviceStatus}`,
        `Channels: ${logs.map((l) => `${l.name}=${l.records} records (${l.sizeMb}MB)`).join(', ')}`,
        `Critical/Error events (last 24h, System+Application): ${errors24h}`,
        `Top Error Providers: ${topProviders.map((tp) => `${tp.provider} (${tp.count})`).join(', ') || 'none'}`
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

    if (kind === 'updates') {
      const p = await execEncodedJson(UPDATES_PROBE_SCRIPT);
      const services = toArray(
        p.services as Array<{ name: string; status: string; startType: string }> | undefined
      );
      const hotfixes = toArray(
        p.hotfixes as Array<{ id: string; desc: string; date: string }> | undefined
      );
      const rebootPending = Boolean(p.rebootPending);

      const sections: LiveCheckSection[] = [
        {
          title: { en: 'Servicing Services & Reboot State', ru: 'Службы обновлений и статус перезагрузки' },
          items: [
            ...services.map((s) => ({
              label: `${s.name}: ${s.status} (${s.startType})`,
              tone: s.status.toLowerCase() === 'running' ? ('success' as const) : ('default' as const)
            })),
            {
              label: `Pending Reboot: ${rebootPending ? 'Yes' : 'No'}`,
              tone: rebootPending ? 'warning' : 'success'
            }
          ]
        },
        {
          title: { en: 'Latest Installed HotFixes (KBs)', ru: 'Последние установленные обновления (KB)' },
          items:
            hotfixes.length > 0
              ? hotfixes.map((hf) => ({
                  label: `${hf.id} (${hf.date})`,
                  tone: 'primary' as const
                }))
              : [{ label: 'No HotFix records returned', tone: 'default' }]
        }
      ];

      const rawSummaryText = [
        '--- Windows Update & WinSxS Live Check (Read-Only) ---',
        `Services: ${services.map((s) => `${s.name}=${s.status} (${s.startType})`).join(', ')}`,
        `Pending Reboot Flag: ${rebootPending ? 'YES' : 'NO'}`,
        `Latest KBs: ${hotfixes.map((hf) => `${hf.id} [${hf.desc}, ${hf.date}]`).join('; ') || 'none'}`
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
