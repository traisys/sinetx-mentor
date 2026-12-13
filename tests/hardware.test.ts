import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  collectDeviceTree,
  collectHardwareInventory,
  parseRawDeviceTreeJson,
  parseRawHardwareJson
} from '../src/modules/hardware/collector';
import {
  cleanSmbiosValue,
  decodeConfigManagerError,
  decodeEdidString,
  decodeSmbiosMemoryType,
  extractBusType,
  formatDeviceClassLabel,
  formatDeviceTreeText,
  formatHardwareSummaryText
} from '../src/modules/hardware/format';

describe('reusable hardware module', () => {
  it('cleans OEM placeholder strings from SMBIOS values', () => {
    expect(cleanSmbiosValue('To Be Filled By O.E.M.')).toBe('');
    expect(cleanSmbiosValue('Default string')).toBe('');
    expect(cleanSmbiosValue('  ASUSTeK   COMPUTER INC. ')).toBe('ASUSTeK COMPUTER INC.');
  });

  it('decodes Windows 10 and Windows 11 SMBIOS memory types including DDR5', () => {
    expect(decodeSmbiosMemoryType(26, 0)).toBe('DDR4');
    expect(decodeSmbiosMemoryType(34, 0)).toBe('DDR5');
    expect(decodeSmbiosMemoryType(35, 0)).toBe('LPDDR5');
    expect(decodeSmbiosMemoryType(0, 24)).toBe('DDR3');
  });

  it('normalizes raw CIM JSON payloads, deduplicates controllers and formats summary text', () => {
    const raw = {
      motherboard: {
        manufacturer: 'ASUSTeK COMPUTER INC.',
        product: 'PRIME B650M-A',
        version: 'Rev 1.xx',
        serialNumber: 'Default string',
        systemManufacturer: 'System manufacturer',
        systemModel: 'System Product Name',
        chassisTypes: [3]
      },
      bios: {
        manufacturer: 'American Megatrends Inc.',
        version: '2412',
        releaseDate: '2025-02-10',
        smbiosVersion: '3.5'
      },
      processors: [
        {
          name: 'AMD Ryzen 7 7700',
          manufacturer: 'AuthenticAMD',
          socket: 'AM5',
          cores: 8,
          logicalProcessors: 16,
          maxClockMhz: 3800,
          currentClockMhz: 3800,
          l2CacheKb: 8192,
          l3CacheKb: 32768,
          architecture: 9,
          virtualizationEnabled: true
        }
      ],
      memory: {
        totalSlots: 4,
        maxCapacityBytes: 137438953472,
        modules: [
          {
            locator: 'DIMM_A2',
            manufacturer: 'Kingston',
            partNumber: 'KF556C36-16',
            capacityBytes: 17179869184,
            speedMhz: 5600,
            configuredSpeedMhz: 5600,
            smbiosMemoryType: 34,
            memoryType: 0,
            formFactor: 8
          }
        ]
      },
      graphics: [
        {
          name: 'NVIDIA GeForce RTX 4070',
          vramBytes: 12884901888,
          driverVersion: '32.0.15.6636',
          driverDate: '2025-01-15',
          horizontal: 2560,
          vertical: 1440,
          refreshRateHz: 144,
          status: 'OK'
        }
      ],
      storage: [
        {
          model: 'Samsung SSD 990 PRO 1TB',
          interfaceType: 'SCSI',
          mediaType: 'SSD',
          busType: 'NVMe',
          sizeBytes: 1000204886016,
          partitions: 3,
          status: 'OK',
          healthStatus: 'Healthy'
        }
      ],
      controllers: [
        { category: 'USB', name: 'USB 3.10 eXtensible Host Controller', manufacturer: 'Microsoft', status: 'OK', errorCode: 0 },
        { category: 'USB', name: 'USB 3.10 eXtensible Host Controller', manufacturer: 'Microsoft', status: 'OK', errorCode: 0 }
      ],
      problemDevices: [
        { name: 'Unknown PCI Device', deviceClass: 'System', manufacturer: '', errorCode: 28, status: 'Error' }
      ],
      warnings: []
    };

    const inventory = parseRawHardwareJson(raw, 420, '2026-12-04T15:00:00.000Z');
    expect(inventory.motherboard.product).toBe('PRIME B650M-A');
    expect(inventory.motherboard.serialNumber).toBe('');
    expect(inventory.memory.usedSlots).toBe(1);
    expect(inventory.memory.totalSlots).toBe(4);
    expect(inventory.memory.modules[0].memoryType).toBe('DDR5');
    expect(inventory.graphics[0].vramBytes).toBe(12884901888);
    expect(inventory.controllers).toHaveLength(1);
    expect(inventory.problemDevices).toHaveLength(1);
    expect(decodeConfigManagerError(28)).toContain('Code 28');

    const summary = formatHardwareSummaryText(inventory);
    expect(summary).toContain('PRIME B650M-A');
    expect(summary).toContain('AMD Ryzen 7 7700');
    expect(summary).toContain('DDR5');
    expect(summary).toContain('NVIDIA GeForce RTX 4070');
  });

  it('uses Get-CimInstance without wmic.exe or ExecutionPolicy Bypass for Win10/Win11 safety', () => {
    const source = readFileSync(
      join(__dirname, '..', 'src/modules/hardware/collector.ts'),
      'utf8'
    );
    const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(codeOnly).toContain('Get-CimInstance');
    expect(codeOnly).not.toMatch(/\bwmic\b/i);
    expect(codeOnly).not.toMatch(/ExecutionPolicy/i);
  });

  it('collects real hardware inventory on this Windows host', async () => {
    const inventory = await collectHardwareInventory();
    expect(inventory.processors.length).toBeGreaterThan(0);
    expect(inventory.processors[0].name.length).toBeGreaterThan(0);
    expect(inventory.memory.totalCapacityBytes).toBeGreaterThan(0);
    expect(inventory.storage.length).toBeGreaterThan(0);
    expect(
      inventory.motherboard.product.length > 0 || inventory.motherboard.manufacturer.length > 0
    ).toBe(true);
  }, 25000);

  it('decodes EDID monitor strings, class labels, bus types and normalizes Device Tree JSON', () => {
    expect(decodeEdidString([76, 71, 32, 85, 76, 84, 82, 65, 0, 0])).toBe('LG ULTRA');
    expect(formatDeviceClassLabel('Display')).toBe('Display adapters');
    expect(extractBusType('PCI\\VEN_10DE&DEV_2786')).toBe('PCI / PCIe');

    const tree = parseRawDeviceTreeJson(
      {
        devices: [
          {
            instanceId: 'PCI\\VEN_10DE&DEV_2786',
            name: 'NVIDIA GeForce RTX 4070',
            deviceClass: 'Display',
            manufacturer: 'NVIDIA',
            status: 'OK',
            errorCode: 0,
            present: true,
            service: 'nvlddmkm',
            driverVersion: '32.0.15.6636',
            driverDate: '2025-01-15',
            driverProvider: 'NVIDIA',
            infName: 'oem12.inf',
            isSigned: true
          },
          {
            instanceId: 'USB\\VID_046D&PID_C52B',
            name: 'Logitech Unifying Receiver',
            deviceClass: 'USB',
            manufacturer: 'Logitech',
            status: 'Unknown',
            errorCode: 45,
            present: false,
            service: 'usbccgp'
          },
          {
            instanceId: 'PCI\\VEN_8086&DEV_9999',
            name: 'Unknown PCI Device',
            deviceClass: 'System',
            manufacturer: '',
            status: 'Error',
            errorCode: 28,
            present: true
          }
        ],
        warnings: []
      },
      310,
      '2026-12-04T16:00:00.000Z'
    );

    expect(tree.totalDevices).toBe(3);
    expect(tree.presentDevices).toBe(2);
    expect(tree.hiddenDevices).toBe(1);
    expect(tree.problemDevices).toBe(1);
    expect(tree.categories.map((c) => c.label)).toEqual([
      'Display adapters',
      'System devices',
      'Universal Serial Bus controllers'
    ]);
    const text = formatDeviceTreeText(tree);
    expect(text).toContain('NVIDIA GeForce RTX 4070');
    expect(text).toContain('[HIDDEN]');
    expect(text).toContain('[ERR 28]');
  });

  it('collects a live Windows Device Tree on this host', async () => {
    const tree = await collectDeviceTree();
    expect(tree.totalDevices).toBeGreaterThan(20);
    expect(tree.presentDevices).toBeGreaterThan(10);
    expect(tree.categories.length).toBeGreaterThan(5);
  }, 30000);
});
