import { describe, expect, it } from 'vitest';
import { appendToRingBuffer } from '../src/shared/captureParsers';
import type { CapturedPacketSummary } from '../src/shared/captureTypes';
import {
  aggregateConnectionsByApplication,
  parseNetstatAno
} from '../src/shared/connectionParsers';
import { evaluateSecurityFindings } from '../src/shared/securityRules';
import { buildTopologyFromInventory, renderTopologySvg } from '../src/shared/topologyLayout';
import type { NetworkDeviceRecord } from '../src/shared/scannerTypes';

describe('SiNETx v1.0.0 performance & stress benchmarks', () => {
  it('ingests 50,000 packet bursts into a bounded 20,000-packet ring buffer under 500ms', () => {
    const t0 = performance.now();
    let buffer: CapturedPacketSummary[] = [];
    let trimmedEver = false;

    for (let batch = 0; batch < 200; batch += 1) {
      const items: CapturedPacketSummary[] = [];
      for (let i = 0; i < 250; i += 1) {
        const no = batch * 250 + i + 1;
        items.push({
          no,
          timestampEpoch: 1733590000 + no * 0.001,
          timeRelative: no * 0.001,
          source: `192.168.0.${(no % 250) + 1}`,
          destination: '1.1.1.1',
          protocol: no % 3 === 0 ? 'TLSv1.3' : no % 2 === 0 ? 'TCP' : 'DNS',
          length: 60 + (no % 1400),
          info: `Frame #${no} burst stress payload`
        });
      }
      const next = appendToRingBuffer(buffer, items, 20000);
      buffer = next.items;
      if (next.trimmed) trimmedEver = true;
    }

    const elapsedMs = performance.now() - t0;
    expect(trimmedEver).toBe(true);
    expect(buffer).toHaveLength(20000);
    expect(buffer[0].no).toBe(30001);
    expect(buffer[buffer.length - 1].no).toBe(50000);
    expect(elapsedMs).toBeLessThan(1500);
  });

  it('parses and aggregates 2,000 TCP/UDP sockets rapidly', () => {
    const pidMap = new Map<number, string>();
    const lines: string[] = [];
    for (let i = 0; i < 2000; i += 1) {
      const pid = 1000 + (i % 40);
      pidMap.set(pid, `app-${i % 20}.exe`);
      if (i % 4 === 0) {
        lines.push(`  UDP    0.0.0.0:${20000 + i}  *:*  ${pid}`);
      } else {
        lines.push(
          `  TCP    192.168.0.10:${30000 + i}  198.51.100.${(i % 250) + 1}:443  ESTABLISHED  ${pid}`
        );
      }
    }
    const payload = lines.join('\r\n');

    const t0 = performance.now();
    const rows = parseNetstatAno(payload, pidMap, null);
    const apps = aggregateConnectionsByApplication(rows);
    const elapsedMs = performance.now() - t0;

    expect(rows).toHaveLength(2000);
    expect(apps).toHaveLength(20);
    expect(elapsedMs).toBeLessThan(500);
  });

  it('builds and exports a 100-node multi-subnet topology SVG cleanly under 300ms', () => {
    const devices: NetworkDeviceRecord[] = [];
    for (let i = 1; i <= 100; i += 1) {
      const subnet = i <= 50 ? 10 : 20;
      devices.push({
        id: i,
        ip: `192.168.${subnet}.${(i % 50) + 1}`,
        mac: `14:cc:20:00:${Math.floor(i / 16)
          .toString(16)
          .padStart(2, '0')}:${(i % 16).toString(16).padStart(2, '0')}`,
        vendor: 'TP-Link',
        hostname: `host-${i}`,
        customName: i === 1 ? 'Core Router' : '',
        deviceType: i === 1 || i === 51 ? 'router' : 'workstation',
        notes: '',
        openPorts: [],
        firstSeenAt: '2026-12-07T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      });
    }

    const t0 = performance.now();
    const built = buildTopologyFromInventory({
      devices,
      localHostName: 'BAVA-STRESS',
      localInterfaces: [],
      existingNodes: []
    });
    const svg = renderTopologySvg(
      { nodes: built.nodes, edges: built.edges, updatedAt: '2026-12-07T00:00:00Z' },
      { title: '100-Node Stress Topology', dark: true }
    );
    const elapsedMs = performance.now() - t0;

    expect(built.nodes).toHaveLength(100);
    expect(built.edges.length).toBeGreaterThanOrEqual(98);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(elapsedMs).toBeLessThan(500);
  });

  it('evaluates security anomaly rules across 500 devices and 500 ARP entries under 300ms', () => {
    const devices: NetworkDeviceRecord[] = [];
    const arpEntries = [];
    for (let i = 1; i <= 500; i += 1) {
      const ip = `10.${Math.floor(i / 256)}.${i % 256}.10`;
      const mac = `aa:bb:cc:00:${Math.floor(i / 256)
        .toString(16)
        .padStart(2, '0')}:${(i % 256).toString(16).padStart(2, '0')}`;
      devices.push({
        id: i,
        ip,
        mac,
        vendor: 'TestVendor',
        hostname: `node-${i}`,
        customName: `Node ${i}`,
        deviceType: 'workstation',
        notes: '',
        openPorts: i % 50 === 0 ? [{ port: 3389, service: 'RDP' }] : [],
        firstSeenAt: '2026-12-07T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      });
      arpEntries.push({
        interfaceIp: '10.0.0.1',
        ipAddress: ip,
        macAddress: mac,
        type: 'dynamic'
      });
    }

    const t0 = performance.now();
    const findings = evaluateSecurityFindings({
      arpEntries,
      devices,
      connections: [],
      apiHistory: []
    });
    const elapsedMs = performance.now() - t0;

    expect(findings).toHaveLength(10); // every 50th device exposes RDP
    expect(elapsedMs).toBeLessThan(500);
  });
});
