/**
 * Self-contained hardware inventory & Windows Device Tree contracts for the
 * reusable Hardware module. Zero dependencies on host application types so
 * `src/modules/hardware/` can be dropped into any Electron + React project.
 */

export const HARDWARE_IPC_CHANNEL = 'hardware:get' as const;
export const HARDWARE_DEVICES_IPC_CHANNEL = 'hardware:devices' as const;

export interface MotherboardInfo {
  manufacturer: string;
  product: string;
  version: string;
  serialNumber: string;
  systemManufacturer: string;
  systemModel: string;
  chassisType: string;
}

export interface BiosInfo {
  manufacturer: string;
  version: string;
  releaseDate: string;
  smbiosVersion: string;
}

export interface FirmwareSecurityInfo {
  firmwareType: 'UEFI' | 'Legacy BIOS' | 'Unknown';
  secureBoot: 'Enabled' | 'Disabled' | 'Unavailable';
  tpmStatus: string;
}

export interface ProcessorInfo {
  name: string;
  manufacturer: string;
  socket: string;
  cores: number;
  logicalProcessors: number;
  maxClockMhz: number;
  currentClockMhz: number;
  l2CacheKb: number;
  l3CacheKb: number;
  architecture: string;
  virtualizationEnabled: boolean | null;
}

export interface MemoryModuleInfo {
  locator: string;
  bankLabel: string;
  manufacturer: string;
  partNumber: string;
  capacityBytes: number;
  speedMhz: number;
  configuredSpeedMhz: number;
  memoryType: string;
  formFactor: string;
}

export interface MemorySummary {
  totalSlots: number;
  usedSlots: number;
  totalCapacityBytes: number;
  maxCapacityBytes: number;
  modules: MemoryModuleInfo[];
}

export interface GraphicsInfo {
  name: string;
  adapterCompatibility: string;
  videoProcessor: string;
  vramBytes: number;
  driverVersion: string;
  driverDate: string;
  resolution: string;
  refreshRateHz: number;
  status: string;
}

export interface MonitorInfo {
  manufacturer: string;
  model: string;
  serialNumber: string;
  yearOfManufacture: number;
}

export interface StorageDriveInfo {
  model: string;
  interfaceType: string;
  mediaType: string;
  busType: string;
  sizeBytes: number;
  serialNumber: string;
  partitions: number;
  status: string;
  healthStatus: string;
}

export interface LogicalVolumeInfo {
  driveLetter: string;
  label: string;
  fileSystem: string;
  sizeBytes: number;
  freeBytes: number;
}

export interface NetworkAdapterInfo {
  name: string;
  manufacturer: string;
  macAddress: string;
  speedMbps: number;
  adapterType: string;
  status: string;
  netEnabled: boolean;
}

export interface AudioDeviceInfo {
  name: string;
  manufacturer: string;
  status: string;
}

export interface BatteryInfo {
  name: string;
  status: string;
  chargePercent: number | null;
  estimatedRunMinutes: number | null;
}

export interface ControllerDeviceInfo {
  category: string;
  name: string;
  manufacturer: string;
  status: string;
  errorCode: number;
}

export interface ProblemDeviceInfo {
  name: string;
  deviceClass: string;
  manufacturer: string;
  errorCode: number;
  status: string;
}

export interface HardwareInventory {
  collectedAt: string;
  collectionDurationMs: number;
  motherboard: MotherboardInfo;
  bios: BiosInfo;
  firmware: FirmwareSecurityInfo;
  processors: ProcessorInfo[];
  memory: MemorySummary;
  graphics: GraphicsInfo[];
  monitors: MonitorInfo[];
  storage: StorageDriveInfo[];
  volumes: LogicalVolumeInfo[];
  network: NetworkAdapterInfo[];
  audio: AudioDeviceInfo[];
  batteries: BatteryInfo[];
  controllers: ControllerDeviceInfo[];
  problemDevices: ProblemDeviceInfo[];
  warnings: string[];
}

export interface DeviceTreeEntry {
  instanceId: string;
  name: string;
  deviceClass: string;
  categoryLabel: string;
  manufacturer: string;
  busType: string;
  status: string;
  errorCode: number;
  present: boolean;
  service: string;
  driverVersion: string;
  driverDate: string;
  driverProvider: string;
  infName: string;
  isSigned: boolean | null;
}

export interface DeviceTreeCategory {
  id: string;
  label: string;
  devices: DeviceTreeEntry[];
  problemCount: number;
  hiddenCount: number;
}

export interface DeviceTreeSnapshot {
  collectedAt: string;
  collectionDurationMs: number;
  totalDevices: number;
  presentDevices: number;
  problemDevices: number;
  hiddenDevices: number;
  categories: DeviceTreeCategory[];
  warnings: string[];
}
