import { createServer, type AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import {
  NetworkDiagnosticsManager,
  NetworkTelemetryCollector
} from '../src/main/engines/network';

describe('NetworkDiagnosticsManager & NetworkTelemetryCollector integration', () => {
  it('probes an open local TCP port accurately via runPortCheck', async () => {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const openPort = (server.address() as AddressInfo).port;

    try {
      const manager = new NetworkDiagnosticsManager({
        onPingEvent: () => undefined,
        onTracerouteEvent: () => undefined
      });
      const res = await manager.runPortCheck({
        host: '127.0.0.1',
        portsSpec: `${openPort}`,
        timeoutMs: 1000
      });
      expect(res.ok).toBe(true);
      expect(res.results).toHaveLength(1);
      expect(res.results[0].port).toBe(openPort);
      expect(res.results[0].status).toBe('open');
      await manager.shutdown();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('collects real host network telemetry and ARP table', async () => {
    const collector = new NetworkTelemetryCollector();
    const snap = await collector.collect(true);
    expect(snap.interfaces.length).toBeGreaterThan(0);
    expect(snap.tcpTotal).toBeGreaterThanOrEqual(0);
    expect(snap.rxBytesTotal).toBeGreaterThanOrEqual(0);

    const manager = new NetworkDiagnosticsManager({
      onPingEvent: () => undefined,
      onTracerouteEvent: () => undefined
    });
    const arp = await manager.getArpTable();
    expect(Array.isArray(arp)).toBe(true);
    await manager.shutdown();
  }, 15000);
});
