import { describe, expect, it } from 'vitest';
import {
  NETWORK_EXPLORER_NODES,
  NETWORK_STACK_LAYERS,
  findNetworkNodeById,
  findNetworkNodesBridgingWindowsId,
  getNetworkNodesForView
} from '../src/shared/networkExplorerData';
import { findArchNodeById } from '../src/shared/windowsArchitectureData';

describe('Network Explorer data & bidirectional Windows Explorer bridges (Stage D)', () => {
  it('has unique IDs, complete EN/RU text, valid protocol links, and valid Windows Explorer bridges', () => {
    const ids = new Set<string>();
    for (const node of NETWORK_EXPLORER_NODES) {
      expect(ids.has(node.id)).toBe(false);
      ids.add(node.id);
      expect(node.title.en.trim().length).toBeGreaterThan(2);
      expect(node.title.ru.trim().length).toBeGreaterThan(2);
      expect(node.purpose.en.trim().length).toBeGreaterThan(10);
      expect(node.purpose.ru.trim().length).toBeGreaterThan(10);
      expect(node.windowsBridgeIds.length).toBeGreaterThan(0);
      expect(node.practiceCommands.length).toBeGreaterThan(0);

      for (const winId of node.windowsBridgeIds) {
        expect(findArchNodeById(winId)).toBeDefined();
      }
      for (const relId of node.relatedNodeIds) {
        expect(findNetworkNodeById(relId)).toBeDefined();
      }
    }
  });

  it('covers TCP/IP 4-layer stack, 7-step Packet Journey, and Enterprise LAN views', () => {
    expect(NETWORK_STACK_LAYERS.map((l) => l.id)).toEqual([
      'l7-application',
      'l4-transport',
      'l3-internet',
      'l2-link'
    ]);

    const stack = getNetworkNodesForView('stack');
    expect(stack.length).toBeGreaterThanOrEqual(10);

    const journey = getNetworkNodesForView('journey');
    expect(journey.map((n) => n.id)).toEqual([
      'pj-app',
      'pj-dns',
      'pj-socket',
      'pj-firewall',
      'pj-route-arp',
      'pj-nic',
      'pj-router-nat'
    ]);

    const enterprise = getNetworkNodesForView('enterprise');
    expect(enterprise.length).toBeGreaterThanOrEqual(5);
  });

  it('resolves reverse bridges from Windows Architecture nodes back to Network Explorer', () => {
    const fwBridges = findNetworkNodesBridgingWindowsId('sec-firewall');
    expect(fwBridges.some((n) => n.id === 'pj-firewall')).toBe(true);
    expect(fwBridges.some((n) => n.id === 'ent-firewall-sec')).toBe(true);

    const tcpipBridges = findNetworkNodesBridgingWindowsId('net-tcpip');
    expect(tcpipBridges.some((n) => n.id === 'net-tcp')).toBe(true);
    expect(tcpipBridges.some((n) => n.id === 'net-routing-nat')).toBe(true);
  });
});
