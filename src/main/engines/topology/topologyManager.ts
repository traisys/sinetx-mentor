import os from 'node:os';
import type { AppDatabase } from '../../database';
import {
  buildTopologyFromInventory,
  computeTopologyLayout,
  type LocalInterfaceHint
} from '../../../shared/topologyLayout';
import type {
  TopologyGraphSnapshot,
  TopologyLayoutPreset
} from '../../../shared/topologyTypes';

export class TopologyManager {
  async importFromScanner(
    database: AppDatabase,
    getIpConfig?: () => Promise<Array<{ name: string; ipv4: string[]; mac: string | null; gateway: string | null }>>
  ): Promise<TopologyGraphSnapshot> {
    const devices = database.listNetworkDevices();
    const existing = database.getTopologyGraph();
    const localInterfaces: LocalInterfaceHint[] = [];

    if (getIpConfig) {
      try {
        const cfgs = await getIpConfig();
        for (const cfg of cfgs) {
          const ip = cfg.ipv4[0] ?? '';
          if (ip && !ip.startsWith('127.') && !ip.startsWith('169.254.')) {
            localInterfaces.push({
              name: cfg.name,
              ip,
              mac: cfg.mac ?? '',
              gateway: cfg.gateway
            });
          }
        }
      } catch {
        // Fallback to Node os.networkInterfaces below.
      }
    }

    if (localInterfaces.length === 0) {
      const ifaces = os.networkInterfaces();
      for (const [name, addrs] of Object.entries(ifaces)) {
        for (const addr of addrs ?? []) {
          if (
            addr.family === 'IPv4' &&
            !addr.internal &&
            !addr.address.startsWith('169.254.')
          ) {
            localInterfaces.push({
              name,
              ip: addr.address,
              mac: addr.mac && addr.mac !== '00:00:00:00:00:00' ? addr.mac : '',
              gateway: null
            });
          }
        }
      }
    }

    const built = buildTopologyFromInventory({
      devices,
      localHostName: os.hostname(),
      localInterfaces,
      existingNodes: existing.nodes
    });

    return database.replaceTopologyGraph(built.nodes, built.edges);
  }

  applyLayout(database: AppDatabase, preset: TopologyLayoutPreset): TopologyGraphSnapshot {
    const current = database.getTopologyGraph();
    const laidOut = computeTopologyLayout(current.nodes, current.edges, preset);
    return database.replaceTopologyGraph(laidOut, current.edges);
  }
}
