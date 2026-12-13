import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  cleanSmbiosValue,
  decodeChassisType,
  decodeEdidString,
  decodeMemoryFormFactor,
  decodeProcessorArchitecture,
  decodeSmbiosMemoryType,
  extractBusType,
  formatDeviceClassLabel
} from './format';
import type {
  AudioDeviceInfo,
  BatteryInfo,
  ControllerDeviceInfo,
  DeviceTreeCategory,
  DeviceTreeEntry,
  DeviceTreeSnapshot,
  FirmwareSecurityInfo,
  GraphicsInfo,
  HardwareInventory,
  LogicalVolumeInfo,
  MemoryModuleInfo,
  MonitorInfo,
  NetworkAdapterInfo,
  ProblemDeviceInfo,
  ProcessorInfo,
  StorageDriveInfo
} from './types';

const execFileAsync = promisify(execFile);

const COLLECTION_TIMEOUT_MS = 25000;
const DEVICE_TREE_TIMEOUT_MS = 30000;
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024;

/**
 * Single read-only PowerShell script using Get-CimInstance (no wmic.exe, full
 * Windows 10 & Windows 11 24H2+ compatibility, no administrator privileges).
 * Each section is guarded in try/catch so a missing optional class never fails
 * the overall inventory.
 */
const HARDWARE_PROBE_SCRIPT = `
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'
$warnings = New-Object System.Collections.Generic.List[string]

function SafeCim([string]$ClassName, [string]$Namespace = 'root/cimv2') {
  try {
    return @(Get-CimInstance -ClassName $ClassName -Namespace $Namespace -ErrorAction Stop)
  } catch {
    $warnings.Add("$ClassName unavailable")
    return @()
  }
}

$board  = (SafeCim 'Win32_BaseBoard') | Select-Object -First 1
$cs     = (SafeCim 'Win32_ComputerSystem') | Select-Object -First 1
$enc    = (SafeCim 'Win32_SystemEnclosure') | Select-Object -First 1
$bios   = (SafeCim 'Win32_BIOS') | Select-Object -First 1
$cpus   = SafeCim 'Win32_Processor'
$memArr = SafeCim 'Win32_PhysicalMemoryArray'
$mems   = SafeCim 'Win32_PhysicalMemory'
$gpus   = SafeCim 'Win32_VideoController'
$disks  = SafeCim 'Win32_DiskDrive'
$vols   = (SafeCim 'Win32_LogicalDisk') | Where-Object { $_.DriveType -in @(2, 3) }
$nics   = (SafeCim 'Win32_NetworkAdapter') | Where-Object { $_.PhysicalAdapter -eq $true -and $_.Name }
$audio  = SafeCim 'Win32_SoundDevice'
$bats   = SafeCim 'Win32_Battery'

# Optional Monitor EDID info (WmiMonitorID) — degrades cleanly in headless/RDP sessions.
$monitors = @()
try {
  $monitors = @(Get-CimInstance -Namespace 'root/wmi' -ClassName 'WmiMonitorID' -ErrorAction Stop | ForEach-Object {
    @{
      manufacturer = @($_.ManufacturerName)
      model = @($_.UserFriendlyName)
      serialNumber = @($_.SerialNumberID)
      yearOfManufacture = [int]$_.YearOfManufacture
    }
  })
} catch {
  $warnings.Add('WmiMonitorID skipped')
}

# Read-only UEFI / Secure Boot detection (no admin required).
$firmwareType = 'Unknown'
try {
  $pe = (Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control' -Name 'PEFirmwareType' -ErrorAction Stop).PEFirmwareType
  if ($pe -eq 2) { $firmwareType = 'UEFI' }
  elseif ($pe -eq 1) { $firmwareType = 'Legacy BIOS' }
} catch {
  if ($env:firmware_type -eq 'UEFI') { $firmwareType = 'UEFI' }
  elseif ($env:firmware_type -eq 'Legacy') { $firmwareType = 'Legacy BIOS' }
}

$secureBoot = 'Unavailable'
try {
  $sb = (Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\SecureBoot\\State' -Name 'UEFISecureBootEnabled' -ErrorAction Stop).UEFISecureBootEnabled
  if ($sb -eq 1) { $secureBoot = 'Enabled' }
  elseif ($sb -eq 0) { $secureBoot = 'Disabled' }
} catch {
  $secureBoot = 'Unavailable'
}

# Optional Storage namespace enrichment (SSD/HDD + NVMe/SATA + Health) — degrades gracefully without admin.
$msftDisks = @{}
try {
  foreach ($pd in @(Get-CimInstance -Namespace 'root/Microsoft/Windows/Storage' -ClassName 'MSFT_PhysicalDisk' -ErrorAction Stop)) {
    if ($null -ne $pd.DeviceId) {
      $msftDisks[[string]$pd.DeviceId] = @{
        MediaType = switch ([int]$pd.MediaType) { 3 { 'HDD' } 4 { 'SSD' } 5 { 'SCM' } default { '' } }
        BusType = switch ([int]$pd.BusType) {
          3 { 'ATA' } 7 { 'USB' } 8 { 'RAID' } 10 { 'SAS' } 11 { 'SATA' } 17 { 'NVMe' } default { '' }
        }
        HealthStatus = switch ([int]$pd.HealthStatus) { 0 { 'Healthy' } 1 { 'Warning' } 2 { 'Unhealthy' } default { '' } }
      }
    }
  }
} catch {
  $warnings.Add('MSFT_PhysicalDisk skipped')
}

# Read-only 64-bit VRAM lookup to bypass WMI AdapterRAM 4 GB uint32 ceiling.
$regVram = @{}
try {
  $videoClass = 'HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}'
  foreach ($sub in @(Get-ChildItem -Path $videoClass -ErrorAction Stop)) {
    if ($sub.PSChildName -match '^\\d{4}$') {
      $props = Get-ItemProperty -Path $sub.PSPath -ErrorAction SilentlyContinue
      $desc = [string]$props.DriverDesc
      $qw = $props.'HardwareInformation.qwMemorySize'
      if ($desc -and $qw) {
        $bytes = 0L
        if ($qw -is [byte[]]) {
          if ($qw.Length -ge 8) { $bytes = [BitConverter]::ToInt64($qw, 0) }
          elseif ($qw.Length -ge 4) { $bytes = [BitConverter]::ToUInt32($qw, 0) }
        } else {
          $bytes = [int64]$qw
        }
        if ($bytes -gt 0) { $regVram[$desc.ToLowerInvariant()] = $bytes }
      }
    }
  }
} catch {
  $warnings.Add('GPU 64-bit VRAM registry lookup skipped')
}

# Key controllers, TPM detection, and any device with a non-zero error code.
$controllers = New-Object System.Collections.Generic.List[object]
$problems = New-Object System.Collections.Generic.List[object]
$tpmStatus = 'Not detected'
try {
  $pnp = @(Get-CimInstance -ClassName 'Win32_PnPEntity' -Property Name,PNPClass,Manufacturer,Status,ConfigManagerErrorCode -ErrorAction Stop)
  foreach ($dev in $pnp) {
    $code = if ($null -ne $dev.ConfigManagerErrorCode) { [int]$dev.ConfigManagerErrorCode } else { 0 }
    if ($dev.PNPClass -eq 'SecurityDevices' -and $dev.Name -match 'Trusted Platform Module|TPM') {
      $tpmStatus = [string]$dev.Name
    }
    if ($code -ne 0 -and $dev.Name) {
      $problems.Add(@{
        name = [string]$dev.Name
        deviceClass = [string]$dev.PNPClass
        manufacturer = [string]$dev.Manufacturer
        errorCode = $code
        status = [string]$dev.Status
      })
    }
    if ($dev.PNPClass -in @('USB', 'HDC', 'SCSIAdapter') -and $dev.Name -and ($dev.Name -match 'Controller|Host|NVMe|SATA|AHCI|RAID|Hub|Chipset')) {
      $controllers.Add(@{
        category = [string]$dev.PNPClass
        name = [string]$dev.Name
        manufacturer = [string]$dev.Manufacturer
        status = [string]$dev.Status
        errorCode = $code
      })
    }
    elseif ($dev.PNPClass -eq 'System' -and $dev.Name -and ($dev.Name -match 'PCI Express|Chipset|SMBus|LPC|Bridge|TPM|Trusted Platform')) {
      $controllers.Add(@{
        category = 'Chipset / Bus'
        name = [string]$dev.Name
        manufacturer = [string]$dev.Manufacturer
        status = [string]$dev.Status
        errorCode = $code
      })
    }
  }
} catch {
  $warnings.Add('Win32_PnPEntity unavailable')
}

$totalSlots = 0
$maxCapKb = 0L
foreach ($arr in $memArr) {
  if ($arr.MemoryDevices) { $totalSlots += [int]$arr.MemoryDevices }
  if ($arr.MaxCapacity) { $maxCapKb += [int64]$arr.MaxCapacity }
}

$payload = @{
  motherboard = @{
    manufacturer = [string]$board.Manufacturer
    product = [string]$board.Product
    version = [string]$board.Version
    serialNumber = [string]$board.SerialNumber
    systemManufacturer = [string]$cs.Manufacturer
    systemModel = [string]$cs.Model
    chassisTypes = @($enc.ChassisTypes)
  }
  bios = @{
    manufacturer = [string]$bios.Manufacturer
    version = [string]$bios.SMBIOSBIOSVersion
    releaseDate = if ($bios.ReleaseDate) { ([datetime]$bios.ReleaseDate).ToString('yyyy-MM-dd') } else { '' }
    smbiosVersion = if ($bios.SMBIOSMajorVersion) { "$($bios.SMBIOSMajorVersion).$($bios.SMBIOSMinorVersion)" } else { '' }
  }
  firmware = @{
    firmwareType = $firmwareType
    secureBoot = $secureBoot
    tpmStatus = $tpmStatus
  }
  processors = @($cpus | ForEach-Object {
    @{
      name = [string]$_.Name
      manufacturer = [string]$_.Manufacturer
      socket = [string]$_.SocketDesignation
      cores = [int]$_.NumberOfCores
      logicalProcessors = [int]$_.NumberOfLogicalProcessors
      maxClockMhz = [int]$_.MaxClockSpeed
      currentClockMhz = [int]$_.CurrentClockSpeed
      l2CacheKb = [int]$_.L2CacheSize
      l3CacheKb = [int]$_.L3CacheSize
      architecture = [int]$_.Architecture
      virtualizationEnabled = $_.VirtualizationFirmwareEnabled
    }
  })
  memory = @{
    totalSlots = $totalSlots
    maxCapacityBytes = $maxCapKb * 1024L
    modules = @($mems | ForEach-Object {
      @{
        locator = [string]$_.DeviceLocator
        bankLabel = [string]$_.BankLabel
        manufacturer = [string]$_.Manufacturer
        partNumber = [string]$_.PartNumber
        capacityBytes = [int64]$_.Capacity
        speedMhz = [int]$_.Speed
        configuredSpeedMhz = [int]$_.ConfiguredClockSpeed
        smbiosMemoryType = [int]$_.SMBIOSMemoryType
        memoryType = [int]$_.MemoryType
        formFactor = [int]$_.FormFactor
      }
    })
  }
  graphics = @($gpus | ForEach-Object {
    $gpuName = [string]$_.Name
    $vram = [int64]$_.AdapterRAM
    $regKey = $gpuName.ToLowerInvariant()
    if ($regVram.ContainsKey($regKey) -and $regVram[$regKey] -gt $vram) {
      $vram = [int64]$regVram[$regKey]
    }
    @{
      name = $gpuName
      adapterCompatibility = [string]$_.AdapterCompatibility
      videoProcessor = [string]$_.VideoProcessor
      vramBytes = $vram
      driverVersion = [string]$_.DriverVersion
      driverDate = if ($_.DriverDate) { ([datetime]$_.DriverDate).ToString('yyyy-MM-dd') } else { '' }
      horizontal = [int]$_.CurrentHorizontalResolution
      vertical = [int]$_.CurrentVerticalResolution
      refreshRateHz = [int]$_.CurrentRefreshRate
      status = [string]$_.Status
    }
  })
  monitors = @($monitors)
  storage = @($disks | ForEach-Object {
    $idx = [string]$_.Index
    $extra = if ($msftDisks.ContainsKey($idx)) { $msftDisks[$idx] } else { $null }
    @{
      model = [string]$_.Model
      interfaceType = [string]$_.InterfaceType
      mediaType = if ($extra -and $extra.MediaType) { [string]$extra.MediaType } else { [string]$_.MediaType }
      busType = if ($extra -and $extra.BusType) { [string]$extra.BusType } else { '' }
      sizeBytes = [int64]$_.Size
      serialNumber = [string]$_.SerialNumber
      partitions = [int]$_.Partitions
      status = [string]$_.Status
      healthStatus = if ($extra -and $extra.HealthStatus) { [string]$extra.HealthStatus } else { '' }
    }
  })
  volumes = @($vols | ForEach-Object {
    @{
      driveLetter = [string]$_.DeviceID
      label = [string]$_.VolumeName
      fileSystem = [string]$_.FileSystem
      sizeBytes = [int64]$_.Size
      freeBytes = [int64]$_.FreeSpace
    }
  })
  network = @($nics | ForEach-Object {
    @{
      name = [string]$_.Name
      manufacturer = [string]$_.Manufacturer
      macAddress = [string]$_.MACAddress
      speedBps = if ($_.Speed) { [int64]$_.Speed } else { 0L }
      adapterType = [string]$_.AdapterType
      status = [string]$_.NetConnectionStatus
      netEnabled = [bool]$_.NetEnabled
    }
  })
  audio = @($audio | ForEach-Object {
    @{
      name = [string]$_.Name
      manufacturer = [string]$_.Manufacturer
      status = [string]$_.Status
    }
  })
  batteries = @($bats | ForEach-Object {
    @{
      name = [string]$_.Name
      status = [string]$_.Status
      chargePercent = $_.EstimatedChargeRemaining
      estimatedRunMinutes = $_.EstimatedRunTime
    }
  })
  controllers = @($controllers | Select-Object -Unique -First 32)
  problemDevices = @($problems | Select-Object -First 32)
  warnings = @($warnings)
}

$payload | ConvertTo-Json -Depth 5 -Compress
`.trim();

/**
 * Full read-only Windows Device Manager tree probe.
 * Uses Get-PnpDevice (for active + hidden/disconnected devices) with graceful
 * fallback to Get-CimInstance Win32_PnPEntity, enriched with driver metadata
 * from Win32_PnPSignedDriver — works on Windows 10 & Windows 11 without admin.
 */
const DEVICE_TREE_PROBE_SCRIPT = `
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'
$warnings = New-Object System.Collections.Generic.List[string]

$drivers = @{}
try {
  foreach ($drv in @(Get-CimInstance -ClassName 'Win32_PnPSignedDriver' -Property DeviceID,DriverVersion,DriverDate,DriverProviderName,InfName,IsSigned -ErrorAction Stop)) {
    if ($drv.DeviceID) {
      $key = ([string]$drv.DeviceID).ToLowerInvariant()
      $signed = if ($null -eq $drv.IsSigned) { $null } else { [bool]$drv.IsSigned }
      $drivers[$key] = [PSCustomObject]@{
        driverVersion = [string]$drv.DriverVersion
        driverDate = if ($drv.DriverDate) { ([datetime]$drv.DriverDate).ToString('yyyy-MM-dd') } else { '' }
        driverProvider = [string]$drv.DriverProviderName
        infName = [string]$drv.InfName
        isSigned = $signed
      }
    }
  }
} catch {
  $warnings.Add('Win32_PnPSignedDriver unavailable')
}

$entries = New-Object System.Collections.Generic.List[object]
$usedPnpCmdlet = $false
try {
  $pnpList = @(Get-PnpDevice -ErrorAction Stop)
  $usedPnpCmdlet = $true
  foreach ($dev in $pnpList) {
    $id = [string]$dev.InstanceId
    $name = if ($dev.FriendlyName) { [string]$dev.FriendlyName } else { [string]$dev.Name }
    if (-not $name -and -not $id) { continue }
    $drv = if ($id) { $drivers[$id.ToLowerInvariant()] } else { $null }
    $entries.Add([PSCustomObject]@{
      instanceId = $id
      name = $name
      deviceClass = [string]$dev.Class
      manufacturer = [string]$dev.Manufacturer
      status = [string]$dev.Status
      errorCode = if ($null -ne $dev.Problem) { [int]$dev.Problem } else { 0 }
      present = [bool]$dev.Present
      service = [string]$dev.Service
      driverVersion = if ($drv) { [string]$drv.driverVersion } else { '' }
      driverDate = if ($drv) { [string]$drv.driverDate } else { '' }
      driverProvider = if ($drv) { [string]$drv.driverProvider } else { '' }
      infName = if ($drv) { [string]$drv.infName } else { '' }
      isSigned = if ($drv) { $drv.isSigned } else { $null }
    })
  }
} catch {
  $warnings.Add('Get-PnpDevice unavailable, falling back to Win32_PnPEntity')
}

if (-not $usedPnpCmdlet) {
  try {
    foreach ($dev in @(Get-CimInstance -ClassName 'Win32_PnPEntity' -Property DeviceID,Name,PNPClass,Manufacturer,Status,ConfigManagerErrorCode,Service -ErrorAction Stop)) {
      $id = [string]$dev.DeviceID
      $name = [string]$dev.Name
      if (-not $name -and -not $id) { continue }
      $drv = if ($id) { $drivers[$id.ToLowerInvariant()] } else { $null }
      $entries.Add([PSCustomObject]@{
        instanceId = $id
        name = $name
        deviceClass = [string]$dev.PNPClass
        manufacturer = [string]$dev.Manufacturer
        status = [string]$dev.Status
        errorCode = if ($null -ne $dev.ConfigManagerErrorCode) { [int]$dev.ConfigManagerErrorCode } else { 0 }
        present = $true
        service = [string]$dev.Service
        driverVersion = if ($drv) { [string]$drv.driverVersion } else { '' }
        driverDate = if ($drv) { [string]$drv.driverDate } else { '' }
        driverProvider = if ($drv) { [string]$drv.driverProvider } else { '' }
        infName = if ($drv) { [string]$drv.infName } else { '' }
        isSigned = if ($drv) { $drv.isSigned } else { $null }
      })
    }
  } catch {
    $warnings.Add('Win32_PnPEntity fallback failed')
  }
}

[PSCustomObject]@{
  devices = $entries.ToArray()
  warnings = $warnings.ToArray()
} | ConvertTo-Json -Depth 4 -Compress
`.trim();

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.map(asRecord);
  if (typeof value === 'object' && value !== null) return [asRecord(value)];
  return [];
}

function asPositiveNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function decodeNetStatus(code: unknown, enabled: boolean): string {
  const map: Record<number, string> = {
    0: 'Disconnected',
    1: 'Connecting',
    2: 'Connected',
    3: 'Disconnecting',
    4: 'Hardware not present',
    5: 'Hardware disabled',
    6: 'Hardware malfunction',
    7: 'Media disconnected'
  };
  const num = Number(code);
  if (Number.isFinite(num) && map[num]) return map[num];
  return enabled ? 'Enabled' : 'Disabled';
}

function parseFirmware(raw: unknown): FirmwareSecurityInfo {
  const fw = asRecord(raw);
  const rawType = asString(fw.firmwareType);
  const firmwareType: FirmwareSecurityInfo['firmwareType'] =
    rawType === 'UEFI' || rawType === 'Legacy BIOS' ? rawType : 'Unknown';
  const rawSb = asString(fw.secureBoot);
  const secureBoot: FirmwareSecurityInfo['secureBoot'] =
    rawSb === 'Enabled' || rawSb === 'Disabled' ? rawSb : 'Unavailable';
  return {
    firmwareType,
    secureBoot,
    tpmStatus: asString(fw.tpmStatus) || 'Not detected'
  };
}

/**
 * Pure parser/normalizer for the PowerShell CIM JSON output. Exported for
 * deterministic unit testing without invoking PowerShell.
 */
export function parseRawHardwareJson(
  raw: unknown,
  collectionDurationMs: number,
  collectedAt: string = new Date().toISOString()
): HardwareInventory {
  const root = asRecord(raw);
  const mb = asRecord(root.motherboard);
  const bios = asRecord(root.bios);
  const mem = asRecord(root.memory);

  const processors: ProcessorInfo[] = asArray(root.processors)
    .map((item) => ({
      name: asString(item.name) || 'Unknown Processor',
      manufacturer: asString(item.manufacturer),
      socket: cleanSmbiosValue(item.socket),
      cores: asPositiveNumber(item.cores),
      logicalProcessors: asPositiveNumber(item.logicalProcessors),
      maxClockMhz: asPositiveNumber(item.maxClockMhz),
      currentClockMhz: asPositiveNumber(item.currentClockMhz),
      l2CacheKb: asPositiveNumber(item.l2CacheKb),
      l3CacheKb: asPositiveNumber(item.l3CacheKb),
      architecture: decodeProcessorArchitecture(item.architecture),
      virtualizationEnabled:
        typeof item.virtualizationEnabled === 'boolean' ? item.virtualizationEnabled : null
    }))
    .filter((p) => p.name.length > 0);

  const modules: MemoryModuleInfo[] = asArray(mem.modules)
    .map((item) => ({
      locator: cleanSmbiosValue(item.locator) || asString(item.locator),
      bankLabel: cleanSmbiosValue(item.bankLabel) || asString(item.bankLabel),
      manufacturer: cleanSmbiosValue(item.manufacturer),
      partNumber: cleanSmbiosValue(item.partNumber),
      capacityBytes: asPositiveNumber(item.capacityBytes),
      speedMhz: asPositiveNumber(item.speedMhz),
      configuredSpeedMhz: asPositiveNumber(item.configuredSpeedMhz),
      memoryType: decodeSmbiosMemoryType(item.smbiosMemoryType, item.memoryType),
      formFactor: decodeMemoryFormFactor(item.formFactor)
    }))
    .filter((m) => m.capacityBytes > 0);

  const totalCapacityBytes = modules.reduce((sum, mod) => sum + mod.capacityBytes, 0);

  const graphics: GraphicsInfo[] = asArray(root.graphics)
    .map((item) => {
      const h = asPositiveNumber(item.horizontal);
      const v = asPositiveNumber(item.vertical);
      return {
        name: asString(item.name) || 'Unknown Display Adapter',
        adapterCompatibility: asString(item.adapterCompatibility),
        videoProcessor: asString(item.videoProcessor),
        vramBytes: asPositiveNumber(item.vramBytes),
        driverVersion: asString(item.driverVersion),
        driverDate: asString(item.driverDate),
        resolution: h > 0 && v > 0 ? `${h} × ${v}` : '',
        refreshRateHz: asPositiveNumber(item.refreshRateHz),
        status: asString(item.status) || 'OK'
      };
    })
    .filter((g) => g.name.length > 0);

  const monitors: MonitorInfo[] = asArray(root.monitors)
    .map((item) => ({
      manufacturer: decodeEdidString(item.manufacturer),
      model: decodeEdidString(item.model),
      serialNumber: decodeEdidString(item.serialNumber),
      yearOfManufacture: asPositiveNumber(item.yearOfManufacture)
    }))
    .filter((m) => m.manufacturer.length > 0 || m.model.length > 0);

  const storage: StorageDriveInfo[] = asArray(root.storage)
    .map((item) => ({
      model: asString(item.model) || 'Unknown Drive',
      interfaceType: asString(item.interfaceType),
      mediaType: asString(item.mediaType),
      busType: asString(item.busType),
      sizeBytes: asPositiveNumber(item.sizeBytes),
      serialNumber: cleanSmbiosValue(item.serialNumber),
      partitions: asPositiveNumber(item.partitions),
      status: asString(item.status) || 'OK',
      healthStatus: asString(item.healthStatus)
    }))
    .filter((d) => d.sizeBytes > 0 || d.model !== 'Unknown Drive');

  const volumes: LogicalVolumeInfo[] = asArray(root.volumes)
    .map((item) => ({
      driveLetter: asString(item.driveLetter),
      label: asString(item.label),
      fileSystem: asString(item.fileSystem),
      sizeBytes: asPositiveNumber(item.sizeBytes),
      freeBytes: asPositiveNumber(item.freeBytes)
    }))
    .filter((v) => v.driveLetter.length > 0);

  const network: NetworkAdapterInfo[] = asArray(root.network)
    .map((item) => {
      const speedBps = asPositiveNumber(item.speedBps);
      const netEnabled = Boolean(item.netEnabled);
      return {
        name: asString(item.name),
        manufacturer: asString(item.manufacturer),
        macAddress: asString(item.macAddress),
        speedMbps: speedBps > 0 && speedBps < 1e15 ? Math.round(speedBps / 1_000_000) : 0,
        adapterType: asString(item.adapterType),
        status: decodeNetStatus(item.status, netEnabled),
        netEnabled
      };
    })
    .filter((n) => n.name.length > 0);

  const audio: AudioDeviceInfo[] = asArray(root.audio)
    .map((item) => ({
      name: asString(item.name),
      manufacturer: asString(item.manufacturer),
      status: asString(item.status) || 'OK'
    }))
    .filter((a) => a.name.length > 0);

  const batteries: BatteryInfo[] = asArray(root.batteries)
    .map((item) => {
      const pct = Number(item.chargePercent);
      const mins = Number(item.estimatedRunMinutes);
      return {
        name: asString(item.name) || 'Battery',
        status: asString(item.status) || 'OK',
        chargePercent: Number.isFinite(pct) && pct >= 0 && pct <= 100 ? Math.round(pct) : null,
        estimatedRunMinutes: Number.isFinite(mins) && mins > 0 && mins < 10000 ? Math.round(mins) : null
      };
    })
    .filter((b) => b.name.length > 0);

  const seenControllers = new Set<string>();
  const controllers: ControllerDeviceInfo[] = [];
  for (const item of asArray(root.controllers)) {
    const name = asString(item.name);
    const category = asString(item.category) || 'Controller';
    const key = `${category}::${name}`;
    if (!name || seenControllers.has(key)) continue;
    seenControllers.add(key);
    controllers.push({
      category,
      name,
      manufacturer: asString(item.manufacturer),
      status: asString(item.status) || 'OK',
      errorCode: asPositiveNumber(item.errorCode)
    });
  }

  const problemDevices: ProblemDeviceInfo[] = asArray(root.problemDevices)
    .map((item) => ({
      name: asString(item.name),
      deviceClass: asString(item.deviceClass) || 'Device',
      manufacturer: asString(item.manufacturer),
      errorCode: asPositiveNumber(item.errorCode),
      status: asString(item.status) || 'Error'
    }))
    .filter((d) => d.name.length > 0 && d.errorCode > 0);

  const warnings = Array.isArray(root.warnings)
    ? root.warnings.filter((w): w is string => typeof w === 'string' && w.length > 0)
    : [];

  return {
    collectedAt,
    collectionDurationMs: Math.max(0, Math.round(collectionDurationMs)),
    motherboard: {
      manufacturer: cleanSmbiosValue(mb.manufacturer),
      product: cleanSmbiosValue(mb.product),
      version: cleanSmbiosValue(mb.version),
      serialNumber: cleanSmbiosValue(mb.serialNumber),
      systemManufacturer: cleanSmbiosValue(mb.systemManufacturer),
      systemModel: cleanSmbiosValue(mb.systemModel),
      chassisType: decodeChassisType(mb.chassisTypes)
    },
    bios: {
      manufacturer: cleanSmbiosValue(bios.manufacturer),
      version: cleanSmbiosValue(bios.version),
      releaseDate: asString(bios.releaseDate),
      smbiosVersion: asString(bios.smbiosVersion)
    },
    firmware: parseFirmware(root.firmware),
    processors,
    memory: {
      totalSlots: asPositiveNumber(mem.totalSlots),
      usedSlots: modules.length,
      totalCapacityBytes,
      maxCapacityBytes: asPositiveNumber(mem.maxCapacityBytes),
      modules
    },
    graphics,
    monitors,
    storage,
    volumes,
    network,
    audio,
    batteries,
    controllers,
    problemDevices,
    warnings
  };
}

/**
 * Pure parser/normalizer for the Windows Device Tree probe. Groups PnP devices
 * into sorted Device Manager branches with problem and hidden counts.
 */
export function parseRawDeviceTreeJson(
  raw: unknown,
  collectionDurationMs: number,
  collectedAt: string = new Date().toISOString()
): DeviceTreeSnapshot {
  const root = asRecord(raw);
  const grouped = new Map<string, { label: string; devices: DeviceTreeEntry[] }>();
  let totalDevices = 0;
  let presentDevices = 0;
  let problemDevices = 0;
  let hiddenDevices = 0;

  for (const item of asArray(root.devices)) {
    const instanceId = asString(item.instanceId);
    const name = asString(item.name) || instanceId;
    if (!name) continue;

    const rawClass = asString(item.deviceClass) || 'Other';
    const categoryLabel = formatDeviceClassLabel(rawClass);
    const errorCode = asPositiveNumber(item.errorCode);
    // Code 45 means device is currently disconnected (hidden in Device Manager).
    const present = item.present === false || errorCode === 45 ? false : true;
    const isRealProblem = errorCode !== 0 && errorCode !== 45;

    const entry: DeviceTreeEntry = {
      instanceId,
      name,
      deviceClass: rawClass,
      categoryLabel,
      manufacturer: cleanSmbiosValue(item.manufacturer) || asString(item.manufacturer),
      busType: extractBusType(instanceId),
      status: asString(item.status) || (present ? 'OK' : 'Unknown'),
      errorCode,
      present,
      service: asString(item.service),
      driverVersion: asString(item.driverVersion),
      driverDate: asString(item.driverDate),
      driverProvider: asString(item.driverProvider),
      infName: asString(item.infName),
      isSigned: typeof item.isSigned === 'boolean' ? item.isSigned : null
    };

    totalDevices += 1;
    if (present) presentDevices += 1;
    else hiddenDevices += 1;
    if (isRealProblem) problemDevices += 1;

    const bucket = grouped.get(rawClass) ?? { label: categoryLabel, devices: [] };
    bucket.devices.push(entry);
    grouped.set(rawClass, bucket);
  }

  const categories: DeviceTreeCategory[] = [...grouped.entries()]
    .map(([id, bucket]) => {
      bucket.devices.sort((a, b) => a.name.localeCompare(b.name));
      return {
        id,
        label: bucket.label,
        devices: bucket.devices,
        problemCount: bucket.devices.filter((d) => d.errorCode !== 0 && d.errorCode !== 45).length,
        hiddenCount: bucket.devices.filter((d) => !d.present).length
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

  const warnings = Array.isArray(root.warnings)
    ? root.warnings.filter((w): w is string => typeof w === 'string' && w.length > 0)
    : [];

  return {
    collectedAt,
    collectionDurationMs: Math.max(0, Math.round(collectionDurationMs)),
    totalDevices,
    presentDevices,
    problemDevices,
    hiddenDevices,
    categories,
    warnings
  };
}

async function runPowerShellJson(script: string, timeoutMs: number): Promise<unknown> {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    {
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: MAX_OUTPUT_BYTES
    }
  );
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error('PowerShell hardware probe returned empty output.');
  }
  return JSON.parse(trimmed) as unknown;
}

/**
 * Collects an Everest-style hardware inventory on Windows 10 & Windows 11
 * using read-only PowerShell Get-CimInstance (no admin rights, no wmic.exe).
 */
export async function collectHardwareInventory(): Promise<HardwareInventory> {
  const startedAt = Date.now();
  const parsed = await runPowerShellJson(HARDWARE_PROBE_SCRIPT, COLLECTION_TIMEOUT_MS);
  return parseRawHardwareJson(parsed, Date.now() - startedAt);
}

/**
 * Collects the full Windows Device Manager PnP tree enriched with driver
 * metadata, including connected and hidden (disconnected) devices.
 */
export async function collectDeviceTree(): Promise<DeviceTreeSnapshot> {
  const startedAt = Date.now();
  const parsed = await runPowerShellJson(DEVICE_TREE_PROBE_SCRIPT, DEVICE_TREE_TIMEOUT_MS);
  return parseRawDeviceTreeJson(parsed, Date.now() - startedAt);
}
