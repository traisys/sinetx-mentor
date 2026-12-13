import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import {
  buildTopologyFromInventory,
  computeTopologyLayout,
  renderTopologySvg,
  serializeTopologyJson
} from '../src/shared/topologyLayout';
import type { NetworkDeviceRecord } from '../src/shared/scannerTypes';

describe('Network Topology layout, export, and SQLite persistence (v0.7.0)', () => {
  it('auto-imports devices from Scanner + local interfaces/gateway and links by subnet', () => {
    const devices: NetworkDeviceRecord[] = [
      {
        id: 1,
        ip: '192.168.10.1',
        mac: '14:cc:20:00:00:01',
        vendor: 'TP-Link',
        hostname: 'gw.lan',
        customName: 'Core Router',
        deviceType: 'unknown',
        notes: 'Edge router',
        openPorts: [],
        firstSeenAt: '2026-12-07T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      },
      {
        id: 2,
        ip: '192.168.10.50',
        mac: 'b8:27:eb:11:22:33',
        vendor: 'Raspberry Pi',
        hostname: 'pi-sensor',
        customName: '',
        deviceType: 'server',
        notes: '',
        openPorts: [],
        firstSeenAt: '2026-12-07T00:00:00Z',
        lastSeenAt: '2026-12-07T00:00:00Z',
        lastStatus: 'online',
        isManual: false
      }
    ];

    const built = buildTopologyFromInventory({
      devices,
      localHostName: 'WORKSTATION-01',
      localInterfaces: [
        {
          name: 'Ethernet',
          ip: '192.168.10.20',
          mac: 'a4:bb:6d:aa:bb:cc',
          gateway: '192.168.10.1'
        }
      ],
      existingNodes: []
    });

    expect(built.nodes).toHaveLength(3);
    const router = built.nodes.find((n) => n.ip === '192.168.10.1');
    const localPc = built.nodes.find((n) => n.ip === '192.168.10.20');
    expect(router?.deviceType).toBe('router');
    expect(router?.label).toBe('Core Router');
    expect(localPc?.isLocal).toBe(true);
    expect(built.edges).toHaveLength(2);
    expect(built.edges.every((e) => e.sourceId === router?.id)).toBe(true);
  });

  it('computes subnet, radial, and grid layouts and exports valid SVG & JSON', () => {
    const built = buildTopologyFromInventory({
      devices: [],
      localHostName: 'BAVA-HOST',
      localInterfaces: [
        { name: 'Ethernet', ip: '10.0.0.5', mac: '', gateway: '10.0.0.1' }
      ],
      existingNodes: []
    });

    const radial = computeTopologyLayout(built.nodes, built.edges, 'radial');
    const grid = computeTopologyLayout(built.nodes, built.edges, 'grid');
    expect(radial).toHaveLength(2);
    expect(grid).toHaveLength(2);
    expect(radial[0].x !== radial[1].x || radial[0].y !== radial[1].y).toBe(true);

    const snapshot = { nodes: radial, edges: built.edges, updatedAt: '2026-12-07T12:00:00Z' };
    const svg = renderTopologySvg(snapshot, { title: 'BavaNET Test', dark: true });
    expect(svg).toContain('<svg');
    expect(svg).toContain('BavaNET Test');
    expect(svg).toContain('10.0.0.1');
    expect(svg).toContain('10.0.0.5');
    expect(svg).toContain('</svg>');

    const json = JSON.parse(serializeTopologyJson(snapshot));
    expect(json.schema).toBe('sinetx/topology');
    expect(json.nodes).toHaveLength(2);
    expect(json.edges).toHaveLength(1);
  });

  it('persists topology nodes and edges in SQLite with move and cascade delete across reopen', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-topo-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    const n1 = db1.upsertTopologyNode({
      label: 'Core Switch',
      ip: '192.168.1.2',
      mac: '14:cc:20:aa:bb:cc',
      deviceType: 'switch',
      vlan: '10',
      status: 'online',
      x: 200,
      y: 120
    });
    const n2 = db1.upsertTopologyNode({
      label: 'NAS Server',
      ip: '192.168.1.10',
      deviceType: 'server',
      status: 'online',
      x: 420,
      y: 260
    });
    const e1 = db1.upsertTopologyEdge({
      sourceId: n1.id,
      targetId: n2.id,
      linkType: 'fiber',
      label: '10G SFP+'
    });
    expect(db1.updateTopologyNodePosition(n2.id, 500, 310)).toBe(true);
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const loaded = db2.getTopologyGraph();
    expect(loaded.nodes).toHaveLength(2);
    expect(loaded.edges).toHaveLength(1);
    expect(loaded.nodes.find((n) => n.id === n1.id)?.vendor).toBe('TP-Link');
    expect(loaded.nodes.find((n) => n.id === n2.id)?.x).toBe(500);
    expect(loaded.edges[0].id).toBe(e1.id);
    expect(loaded.edges[0].linkType).toBe('fiber');

    // Deleting a node cascades to its connected edges.
    expect(db2.deleteTopologyNode(n1.id)).toBe(true);
    const afterDelete = db2.getTopologyGraph();
    expect(afterDelete.nodes).toHaveLength(1);
    expect(afterDelete.edges).toHaveLength(0);
    db2.close();
  });
});
