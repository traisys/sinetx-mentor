import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import { detectLocalSubnets } from '../src/main/engines/scanner';
import { lookupOuiVendor, normalizeMac } from '../src/shared/ouiVendors';
import {
  cidrFromIpAndMask,
  computeScanDiff,
  intToIpv4,
  ipv4ToInt,
  parseScanTargetRange
} from '../src/shared/scannerParsers';
import type { NetworkDeviceRecord, ScannedHostResult } from '../src/shared/scannerTypes';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('subnet parser and OUI vendor lookup', () => {
  it('parses CIDR, short range, full range, and single IP targets', () => {
    const cidr = parseScanTargetRange('192.168.0.248/24');
    expect(cidr.ok).toBe(true);
    if (cidr.ok) {
      expect(cidr.normalizedRange).toBe('192.168.0.0/24');
      expect(cidr.ips).toHaveLength(254);
      expect(cidr.ips[0]).toBe('192.168.0.1');
      expect(cidr.ips[253]).toBe('192.168.0.254');
    }

    const shortRange = parseScanTargetRange('192.168.1.10-12');
    expect(shortRange).toEqual({
      ok: true,
      ips: ['192.168.1.10', '192.168.1.11', '192.168.1.12'],
      normalizedRange: '192.168.1.10-192.168.1.12'
    });

    const single = parseScanTargetRange('10.0.0.5');
    expect(single).toEqual({ ok: true, ips: ['10.0.0.5'], normalizedRange: '10.0.0.5' });

    expect(parseScanTargetRange('10.0.0.0/16').ok).toBe(false);
    expect(parseScanTargetRange('192.168.0.10-5').ok).toBe(false);
    expect(parseScanTargetRange('not-an-ip').ok).toBe(false);
  });

  it('computes CIDR suggestions cleanly and converts IPv4 <-> integer', () => {
    expect(intToIpv4(ipv4ToInt('192.168.0.1')!)).toBe('192.168.0.1');
    expect(cidrFromIpAndMask('192.168.0.248', '255.255.255.0')).toEqual({
      cidr: '192.168.0.0/24',
      hostCount: 254
    });
    expect(cidrFromIpAndMask('172.16.5.10', '255.255.0.0')).toEqual({
      cidr: '172.16.5.0/24',
      hostCount: 254
    });
  });

  it('resolves offline OUI vendors and detects locally administered MACs', () => {
    expect(normalizeMac('90-5C-44-98-98-2F')).toBe('90:5c:44:98:98:2f');
    expect(lookupOuiVendor('90-5c-44-98-98-2f')).toBe('Compal Broadband');
    expect(lookupOuiVendor('04:92:26:cd:56:7f')).toBe('ASUSTek');
    expect(lookupOuiVendor('14:cc:20:11:22:33')).toBe('TP-Link');
    expect(lookupOuiVendor('00:1a:a0:11:22:33')).toBe('Dell');
    expect(lookupOuiVendor('02:aa:bb:cc:dd:ee')).toBe('Private / Locally Administered');
    expect(lookupOuiVendor('invalid')).toBe('');
  });

  it('computes scan diffs (new, online, missing) accurately', () => {
    const previous: NetworkDeviceRecord[] = [
      {
        id: 1,
        ip: '192.168.0.1',
        mac: '90:5c:44:98:98:2f',
        vendor: 'Compal Broadband',
        hostname: 'router',
        customName: 'Main Router',
        deviceType: 'router',
        notes: '',
        openPorts: [],
        firstSeenAt: '2026-12-01T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      },
      {
        id: 2,
        ip: '192.168.0.20',
        mac: '00:1a:a0:aa:bb:cc',
        vendor: 'Dell',
        hostname: 'r420',
        customName: 'Dell R420',
        deviceType: 'server',
        notes: '',
        openPorts: [],
        firstSeenAt: '2026-12-01T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      }
    ];

    const scanned: ScannedHostResult[] = [
      {
        ip: '192.168.0.1',
        mac: '90:5c:44:98:98:2f',
        vendor: 'Compal Broadband',
        hostname: 'router',
        rttMs: 1,
        openPorts: [],
        isLocalHost: false,
        diffState: 'online'
      },
      {
        ip: '192.168.0.99',
        mac: '14:cc:20:aa:bb:cc',
        vendor: 'TP-Link',
        hostname: '',
        rttMs: 2,
        openPorts: [],
        isLocalHost: false,
        diffState: 'online'
      }
    ];

    const diff = computeScanDiff(
      scanned,
      new Set(['192.168.0.1', '192.168.0.20', '192.168.0.99']),
      previous
    );
    expect(diff.newCount).toBe(1);
    expect(diff.missingCount).toBe(1);
    expect(diff.annotatedHosts.find((h) => h.ip === '192.168.0.1')?.diffState).toBe('online');
    expect(diff.annotatedHosts.find((h) => h.ip === '192.168.0.99')?.diffState).toBe('new');
    expect(diff.missingHosts[0].ip).toBe('192.168.0.20');
  });
});

describe('SQLite device registry and scan history persistence', () => {
  it('persists manual edits, scan results (preserving custom labels), and scan history across reopen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sinetx-scan-db-'));
    tempDirs.push(dir);

    const db1 = await AppDatabase.open(dir);
    const created = db1.upsertNetworkDevice({
      ip: '192.168.0.10',
      mac: '00:1a:a0:11:22:33',
      customName: 'Dell PowerEdge R420',
      deviceType: 'server',
      notes: 'Windows Server 2022',
      isManual: true
    });
    expect(created.vendor).toBe('Dell');
    expect(created.customName).toBe('Dell PowerEdge R420');

    db1.applyScanResultsToRegistry(
      [
        {
          ip: '192.168.0.10',
          mac: '00:1a:a0:11:22:33',
          vendor: 'Dell',
          hostname: 'bava-r420.local',
          rttMs: 1,
          openPorts: [{ port: 3389, service: 'RDP' }],
          isLocalHost: false,
          diffState: 'online'
        }
      ],
      new Set(['192.168.0.10']),
      '2026-12-07T17:30:00Z'
    );

    db1.recordScanHistory({
      startedAt: '2026-12-07T17:29:55Z',
      completedAt: '2026-12-07T17:30:00Z',
      targetRange: '192.168.0.10',
      hostsScanned: 1,
      hostsOnline: 1,
      newDevices: 0,
      missingDevices: 0,
      results: []
    });
    db1.close();

    const db2 = await AppDatabase.open(dir);
    const devices = db2.listNetworkDevices();
    expect(devices).toHaveLength(1);
    expect(devices[0].customName).toBe('Dell PowerEdge R420');
    expect(devices[0].deviceType).toBe('server');
    expect(devices[0].lastStatus).toBe('online');
    expect(devices[0].openPorts).toEqual([{ port: 3389, service: 'RDP' }]);
    expect(db2.listScanHistory()).toHaveLength(1);

    expect(db2.deleteNetworkDevice(devices[0].id)).toBe(true);
    expect(db2.listNetworkDevices()).toHaveLength(0);
    db2.close();
  });

  it('detects at least one local subnet on this host', () => {
    const subnets = detectLocalSubnets();
    expect(Array.isArray(subnets)).toBe(true);
    expect(subnets.length).toBeGreaterThan(0);
  });
});
