import type { DeviceTreeSnapshot, HardwareInventory } from './types';

const SMBIOS_JUNK = new Set([
  '',
  'default string',
  'to be filled by o.e.m.',
  'to be filled by oem',
  'system manufacturer',
  'system product name',
  'system version',
  'system serial number',
  'chassis serial number',
  'base board serial number',
  'not specified',
  'none',
  'n/a',
  'unknown',
  'undefined',
  '00000000',
  '000000000000',
  'ffffffff',
  '123456789'
]);

/** Cleans raw SMBIOS/WMI strings, removing OEM placeholder values. */
export function cleanSmbiosValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  const collapsed = value.replace(/\s+/g, ' ').trim();
  if (SMBIOS_JUNK.has(collapsed.toLowerCase())) return '';
  return collapsed;
}

/** Decodes WmiMonitorID uint16 character arrays into clean ASCII strings. */
export function decodeEdidString(input: unknown): string {
  if (typeof input === 'string') return cleanSmbiosValue(input);
  if (!Array.isArray(input)) return '';
  let text = '';
  for (const code of input) {
    const num = Number(code);
    if (!Number.isFinite(num) || num === 0) break;
    if (num >= 32 && num <= 126) text += String.fromCharCode(num);
  }
  return cleanSmbiosValue(text);
}

/**
 * Maps SMBIOS 3.x memory type codes (including DDR4, DDR5, LPDDR5, LPDDR5X)
 * with fallback to the legacy WMI MemoryType field for Windows 10/11 parity.
 */
export function decodeSmbiosMemoryType(smbiosCode: unknown, legacyCode?: unknown): string {
  const smbiosMap: Record<number, string> = {
    20: 'DDR',
    21: 'DDR2',
    22: 'DDR2 FB-DIMM',
    24: 'DDR3',
    26: 'DDR4',
    27: 'LPDDR',
    28: 'LPDDR2',
    29: 'LPDDR3',
    30: 'LPDDR4',
    34: 'DDR5',
    35: 'LPDDR5',
    36: 'LPDDR5X'
  };
  const smbiosNum = Number(smbiosCode);
  if (Number.isFinite(smbiosNum) && smbiosMap[smbiosNum]) {
    return smbiosMap[smbiosNum];
  }

  const legacyMap: Record<number, string> = {
    20: 'DDR',
    21: 'DDR2',
    24: 'DDR3',
    26: 'DDR4'
  };
  const legacyNum = Number(legacyCode);
  if (Number.isFinite(legacyNum) && legacyMap[legacyNum]) {
    return legacyMap[legacyNum];
  }
  return 'Unknown';
}

export function decodeMemoryFormFactor(code: unknown): string {
  const map: Record<number, string> = {
    8: 'DIMM',
    12: 'SODIMM',
    13: 'SRIMM',
    15: 'FB-DIMM',
    16: 'Die',
    23: 'Row of chips'
  };
  const num = Number(code);
  return Number.isFinite(num) && map[num] ? map[num] : '';
}

export function decodeChassisType(codes: unknown): string {
  const list = Array.isArray(codes) ? codes : [codes];
  const map: Record<number, string> = {
    3: 'Desktop',
    4: 'Low Profile Desktop',
    6: 'Mini Tower',
    7: 'Tower',
    8: 'Portable',
    9: 'Laptop',
    10: 'Notebook',
    13: 'All-in-One',
    14: 'Sub Notebook',
    15: 'Space-Saving Desktop',
    17: 'Main Server Chassis',
    23: 'Rack Mount Chassis',
    30: 'Tablet',
    31: 'Convertible',
    32: 'Detachable',
    35: 'Mini PC'
  };
  for (const entry of list) {
    const num = Number(entry);
    if (Number.isFinite(num) && map[num]) return map[num];
  }
  return 'Desktop / Standard';
}

export function decodeProcessorArchitecture(code: unknown): string {
  const map: Record<number, string> = {
    0: 'x86',
    5: 'ARM',
    6: 'Itanium',
    9: 'x64 (AMD64)',
    12: 'ARM64'
  };
  const num = Number(code);
  return Number.isFinite(num) && map[num] ? map[num] : 'Unknown';
}

export function decodeConfigManagerError(code: number): string {
  const map: Record<number, string> = {
    0: 'Working properly',
    1: 'Device is not configured correctly (Code 1)',
    10: 'Device cannot start (Code 10)',
    12: 'Not enough free resources (Code 12)',
    14: 'Restart required (Code 14)',
    18: 'Reinstall drivers for this device (Code 18)',
    22: 'Device is disabled (Code 22)',
    24: 'Device is not present or not working properly (Code 24)',
    28: 'Drivers are not installed (Code 28)',
    31: 'Windows cannot load the required drivers (Code 31)',
    39: 'Driver is corrupted or missing (Code 39)',
    43: 'Windows stopped this device because it reported problems (Code 43)',
    45: 'Device is currently not connected (Code 45)'
  };
  return map[code] ?? `Windows Device Manager error (Code ${code})`;
}

/** Maps raw Windows PNPClass names to classic Device Manager branch labels. */
export function formatDeviceClassLabel(pnpClass: string): string {
  const normalized = pnpClass.trim();
  const map: Record<string, string> = {
    AudioEndpoint: 'Audio inputs and outputs',
    Battery: 'Batteries',
    Biometric: 'Biometric devices',
    Bluetooth: 'Bluetooth',
    Camera: 'Cameras',
    CDROM: 'DVD/CD-ROM drives',
    Computer: 'Computer',
    DiskDrive: 'Disk drives',
    Display: 'Display adapters',
    Firmware: 'Firmware',
    HDC: 'IDE ATA/ATAPI controllers',
    HIDClass: 'Human Interface Devices',
    Image: 'Imaging devices',
    Keyboard: 'Keyboards',
    MEDIA: 'Sound, video and game controllers',
    Memory: 'Memory technology devices',
    Modem: 'Modems',
    Monitor: 'Monitors',
    Mouse: 'Mice and other pointing devices',
    Net: 'Network adapters',
    Ports: 'Ports (COM & LPT)',
    Printer: 'Printers',
    PrintQueue: 'Print queues',
    Processor: 'Processors',
    SCSIAdapter: 'Storage controllers',
    SecurityDevices: 'Security devices',
    Sensor: 'Sensors',
    SmartCardReader: 'Smart card readers',
    SoftwareComponent: 'Software components',
    SoftwareDevice: 'Software devices',
    System: 'System devices',
    USB: 'Universal Serial Bus controllers',
    USBDevice: 'Universal Serial Bus devices',
    Volume: 'Storage volumes',
    VolumeSnapshot: 'Storage volume shadow copies',
    WPD: 'Portable Devices'
  };
  return map[normalized] || (normalized ? normalized : 'Other devices');
}

/** Extracts a readable bus / enumerator label from a Windows Device Instance ID. */
export function extractBusType(instanceId: string): string {
  const prefix = instanceId.split('\\')[0]?.toUpperCase() ?? '';
  const map: Record<string, string> = {
    PCI: 'PCI / PCIe',
    USB: 'USB',
    USBSTOR: 'USB Storage',
    ACPI: 'ACPI',
    HID: 'HID',
    HDAUDIO: 'HD Audio',
    SCSI: 'SCSI / SATA / NVMe',
    IDE: 'IDE / SATA',
    STORAGE: 'Storage',
    DISPLAY: 'Display',
    BTH: 'Bluetooth',
    BTHENUM: 'Bluetooth',
    SWD: 'Software',
    ROOT: 'Root / Virtual',
    UMB: 'User-Mode Bus',
    UEFI: 'UEFI Firmware'
  };
  return map[prefix] || prefix || 'Unknown';
}

export function formatHardwareBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const decimals = unit <= 1 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unit]}`;
}

export function formatClockMhz(mhz: number): string {
  if (!Number.isFinite(mhz) || mhz <= 0) return 'Unknown';
  if (mhz >= 1000) {
    return `${(mhz / 1000).toFixed(2)} GHz (${Math.round(mhz)} MHz)`;
  }
  return `${Math.round(mhz)} MHz`;
}

export function formatCacheKb(kb: number): string {
  if (!Number.isFinite(kb) || kb <= 0) return 'N/A';
  if (kb >= 1024) {
    const mb = kb / 1024;
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
  }
  return `${Math.round(kb)} KB`;
}

export function formatLinkSpeed(mbps: number): string {
  if (!Number.isFinite(mbps) || mbps <= 0) return '—';
  if (mbps >= 1000) {
    const gbps = mbps / 1000;
    return `${Number.isInteger(gbps) ? gbps : gbps.toFixed(1)} Gbps`;
  }
  return `${Math.round(mbps)} Mbps`;
}

export function formatMotherboardTitle(inventory: HardwareInventory): string {
  const { manufacturer, product } = inventory.motherboard;
  if (manufacturer && product) {
    return product.toLowerCase().startsWith(manufacturer.toLowerCase())
      ? product
      : `${manufacturer} ${product}`;
  }
  return product || manufacturer || 'Unknown motherboard';
}

/** Builds a clean plain-text Everest-style summary for clipboard export. */
export function formatHardwareSummaryText(inventory: HardwareInventory): string {
  const lines: string[] = [
    `Hardware Summary — collected ${inventory.collectedAt}`,
    '====================================================',
    '',
    '[Motherboard & BIOS]',
    `  Motherboard: ${formatMotherboardTitle(inventory)}${
      inventory.motherboard.version ? ` (Rev. ${inventory.motherboard.version})` : ''
    }`,
    `  Chassis:     ${inventory.motherboard.chassisType || 'Unknown'}`,
    `  BIOS/UEFI:   ${[inventory.bios.manufacturer, inventory.bios.version].filter(Boolean).join(' ') || 'Unknown'}${
      inventory.bios.releaseDate ? ` (${inventory.bios.releaseDate})` : ''
    }`,
    `  Boot / Sec:  ${inventory.firmware.firmwareType} | Secure Boot: ${inventory.firmware.secureBoot} | TPM: ${inventory.firmware.tpmStatus}`,
    ''
  ];

  lines.push('[Processors]');
  for (const cpu of inventory.processors) {
    lines.push(
      `  ${cpu.name} | Socket ${cpu.socket || 'Unknown'} | ${cpu.cores}C/${cpu.logicalProcessors}T | Max ${formatClockMhz(cpu.maxClockMhz)} | L2 ${formatCacheKb(cpu.l2CacheKb)} / L3 ${formatCacheKb(cpu.l3CacheKb)}`
    );
  }
  lines.push('');

  lines.push(
    `[Memory] ${formatHardwareBytes(inventory.memory.totalCapacityBytes)} (${inventory.memory.usedSlots}/${inventory.memory.totalSlots || inventory.memory.usedSlots} slots used)`
  );
  for (const mod of inventory.memory.modules) {
    lines.push(
      `  ${mod.locator || mod.bankLabel || 'Slot'}: ${formatHardwareBytes(mod.capacityBytes)} ${mod.memoryType} @ ${mod.configuredSpeedMhz || mod.speedMhz || '?'} MHz${
        mod.manufacturer ? ` · ${mod.manufacturer}` : ''
      }${mod.partNumber ? ` (${mod.partNumber})` : ''}`
    );
  }
  lines.push('');

  lines.push('[Graphics & Monitors]');
  for (const gpu of inventory.graphics) {
    lines.push(
      `  GPU: ${gpu.name} | VRAM: ${formatHardwareBytes(gpu.vramBytes)} | Driver: ${gpu.driverVersion || 'Unknown'}${
        gpu.resolution ? ` | ${gpu.resolution}${gpu.refreshRateHz ? ` @ ${gpu.refreshRateHz} Hz` : ''}` : ''
      }`
    );
  }
  for (const mon of inventory.monitors) {
    lines.push(
      `  Monitor: ${[mon.manufacturer, mon.model].filter(Boolean).join(' ') || 'Generic Monitor'}${
        mon.yearOfManufacture ? ` (${mon.yearOfManufacture})` : ''
      }`
    );
  }
  lines.push('');

  lines.push('[Storage Drives]');
  for (const drive of inventory.storage) {
    const kind = [drive.mediaType, drive.busType || drive.interfaceType].filter(Boolean).join(' / ');
    lines.push(
      `  ${drive.model} | ${formatHardwareBytes(drive.sizeBytes)}${kind ? ` (${kind})` : ''} | Status: ${drive.healthStatus || drive.status}`
    );
  }
  lines.push('');

  if (inventory.network.length > 0) {
    lines.push('[Network Adapters]');
    for (const nic of inventory.network) {
      lines.push(
        `  ${nic.name} | ${nic.macAddress || 'No MAC'} | ${formatLinkSpeed(nic.speedMbps)}`
      );
    }
    lines.push('');
  }

  if (inventory.audio.length > 0) {
    lines.push('[Audio Devices]');
    for (const audio of inventory.audio) {
      lines.push(`  ${audio.name}${audio.manufacturer ? ` (${audio.manufacturer})` : ''}`);
    }
    lines.push('');
  }

  if (inventory.problemDevices.length > 0) {
    lines.push('[Problem Devices]');
    for (const dev of inventory.problemDevices) {
      lines.push(`  ! ${dev.name}: ${decodeConfigManagerError(dev.errorCode)}`);
    }
  }

  return lines.join('\n').trim();
}

/** Builds a plain-text hierarchical Device Tree export for clipboard copy. */
export function formatDeviceTreeText(snapshot: DeviceTreeSnapshot): string {
  const lines: string[] = [
    `Windows Device Tree — collected ${snapshot.collectedAt}`,
    `Total: ${snapshot.totalDevices} (${snapshot.presentDevices} connected, ${snapshot.hiddenDevices} hidden, ${snapshot.problemDevices} problems)`,
    '===================================================='
  ];
  for (const category of snapshot.categories) {
    lines.push('', `[${category.label}] (${category.devices.length})`);
    for (const dev of category.devices) {
      const flag =
        dev.errorCode !== 0 && dev.errorCode !== 45
          ? `[ERR ${dev.errorCode}] `
          : !dev.present
            ? '[HIDDEN] '
            : '';
      const driver = dev.driverVersion ? ` · v${dev.driverVersion}` : '';
      lines.push(`  - ${flag}${dev.name}${driver} (${dev.instanceId})`);
    }
  }
  return lines.join('\n').trim();
}
