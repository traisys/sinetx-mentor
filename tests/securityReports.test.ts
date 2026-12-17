import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import {
  renderTechnicalReportHtml,
  serializeIncidentDatasetJson,
  serializeSecurityEventsCsv,
  serializeTechnicalReportJson
} from '../src/shared/reportExporters';
import {
  compareScanSnapshots,
  computeSecurityScore,
  evaluateSecurityFindings
} from '../src/shared/securityRules';
import type { ScanHistoryRecord } from '../src/shared/scannerTypes';

describe('Network Security, History Diff & Technical Reports (v0.9.0)', () => {
  it('detects IP conflicts, ARP spoofing, unknown devices, risky ports, and plaintext HTTP', () => {
    const findings = evaluateSecurityFindings({
      arpEntries: [
        { interfaceIp: '192.168.0.10', ipAddress: '192.168.0.50', macAddress: 'aa-bb-cc-00-00-01', type: 'dynamic' },
        { interfaceIp: '192.168.0.10', ipAddress: '192.168.0.50', macAddress: 'aa-bb-cc-00-00-02', type: 'dynamic' },
        { interfaceIp: '192.168.0.10', ipAddress: '192.168.0.61', macAddress: 'de-ad-be-ef-00-01', type: 'dynamic' },
        { interfaceIp: '192.168.0.10', ipAddress: '192.168.0.62', macAddress: 'de-ad-be-ef-00-01', type: 'dynamic' },
        { interfaceIp: '192.168.0.10', ipAddress: '192.168.0.63', macAddress: 'de-ad-be-ef-00-01', type: 'dynamic' }
      ],
      devices: [
        {
          id: 1,
          ip: '192.168.0.80',
          mac: '11:22:33:44:55:66',
          vendor: 'Unknown',
          hostname: '',
          customName: '',
          deviceType: 'unknown',
          notes: '',
          openPorts: [{ port: 23, service: 'Telnet' }],
          firstSeenAt: '2026-12-07T00:00:00Z',
          lastSeenAt: '2026-12-07T00:00:00Z',
          lastStatus: 'online',
          isManual: false
        }
      ],
      connections: [
        {
          key: 'TCP|0.0.0.0:445|0.0.0.0:0|4',
          protocol: 'TCP',
          localAddress: '0.0.0.0',
          localPort: 445,
          remoteAddress: '0.0.0.0',
          remotePort: 0,
          state: 'LISTENING',
          pid: 4,
          processName: 'System',
          service: 'SMB',
          isLoopback: false,
          isNew: false
        }
      ],
      apiHistory: [
        {
          id: 1,
          executedAt: '2026-12-07T00:00:00Z',
          method: 'GET',
          url: 'http://127.0.0.1:8080/health',
          requestHeaders: [],
          requestBodyPreview: '',
          statusCode: 200,
          totalMs: 5,
          bodyBytes: 12,
          tlsProtocol: '',
          error: ''
        },
        {
          id: 2,
          executedAt: '2026-12-07T00:00:00Z',
          method: 'GET',
          url: 'http://insecure.example.com/api',
          requestHeaders: [],
          requestBodyPreview: '',
          statusCode: 200,
          totalMs: 25,
          bodyBytes: 64,
          tlsProtocol: '',
          error: ''
        }
      ],
      plaintextPcapHttpCount: 3
    });

    const categories = new Set(findings.map((f) => f.category));
    expect(categories.has('ip_conflict')).toBe(true);
    expect(categories.has('arp_spoof')).toBe(true);
    expect(categories.has('unknown_device')).toBe(true);
    expect(categories.has('risky_port')).toBe(true);
    expect(categories.has('plaintext_http')).toBe(true);
    // Loopback HTTP must NOT be flagged.
    expect(findings.some((f) => f.affectedEntity.includes('127.0.0.1'))).toBe(false);
  });

  it('compares two historical scan snapshots accurately', () => {
    const baseline: ScanHistoryRecord = {
      id: 1,
      startedAt: '2026-12-07T10:00:00Z',
      completedAt: '2026-12-07T10:00:10Z',
      targetRange: '192.168.0.0/24',
      hostsScanned: 254,
      hostsOnline: 2,
      newDevices: 2,
      missingDevices: 0,
      results: [
        {
          ip: '192.168.0.1',
          mac: '14:cc:20:00:00:01',
          vendor: 'TP-Link',
          hostname: 'router',
          rttMs: 1,
          openPorts: [{ port: 80, service: 'HTTP' }],
          diffState: 'online',
          isLocalHost: false
        },
        {
          ip: '192.168.0.20',
          mac: 'aa:bb:cc:dd:ee:01',
          vendor: 'Intel',
          hostname: 'old-pc',
          rttMs: 2,
          openPorts: [],
          diffState: 'online',
          isLocalHost: false
        }
      ]
    };

    const target: ScanHistoryRecord = {
      ...baseline,
      id: 2,
      completedAt: '2026-12-07T11:00:10Z',
      results: [
        {
          ip: '192.168.0.1',
          mac: '14:cc:20:00:00:01',
          vendor: 'TP-Link',
          hostname: 'router',
          rttMs: 1,
          openPorts: [
            { port: 80, service: 'HTTP' },
            { port: 443, service: 'HTTPS' }
          ],
          diffState: 'online',
          isLocalHost: false
        },
        {
          ip: '192.168.0.30',
          mac: 'b8:27:eb:00:00:01',
          vendor: 'Raspberry Pi',
          hostname: 'pi-node',
          rttMs: 3,
          openPorts: [{ port: 22, service: 'SSH' }],
          diffState: 'new',
          isLocalHost: false
        }
      ]
    };

    const diff = compareScanSnapshots(baseline, target);
    expect(diff.addedHosts).toHaveLength(1);
    expect(diff.addedHosts[0].ip).toBe('192.168.0.30');
    expect(diff.removedHosts).toHaveLength(1);
    expect(diff.removedHosts[0].ip).toBe('192.168.0.20');
    expect(diff.changedHosts).toHaveLength(1);
    expect(diff.changedHosts[0].addedPorts).toEqual([443]);
    expect(diff.unchangedCount).toBe(0);
  });

  it('persists deduplicated security_events in SQLite, updates score & status, and exports JSON/CSV/HTML/Dataset', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinetx-sec-db-'));
    const dbPath = path.join(dir, 'sinetx.sqlite');

    const db1 = await AppDatabase.open(dbPath);
    const drafts = evaluateSecurityFindings({
      arpEntries: [],
      devices: [
        {
          id: 1,
          ip: '10.0.0.5',
          mac: '14:cc:20:11:22:33',
          vendor: 'TP-Link',
          hostname: '',
          customName: '',
          deviceType: 'unknown',
          notes: '',
          openPorts: [{ port: 23, service: 'Telnet' }],
          firstSeenAt: '2026-12-07T00:00:00Z',
          lastSeenAt: '2026-12-07T00:00:00Z',
          lastStatus: 'online',
          isManual: false
        }
      ],
      connections: [],
      apiHistory: []
    });

    const r1 = db1.upsertSecurityFindings(drafts, '2026-12-07T18:00:00Z');
    expect(r1.newCount).toBe(2);
    // Re-running same audit deduplicates & increments occurrenceCount.
    const r2 = db1.upsertSecurityFindings(drafts, '2026-12-07T18:05:00Z');
    expect(r2.newCount).toBe(0);
    expect(r2.events).toHaveLength(2);
    expect(r2.events[0].occurrenceCount).toBe(2);

    const scoreOpen = computeSecurityScore(r2.events);
    expect(scoreOpen).toBe(100 - 25 - 7); // critical + medium

    const critId = r2.events.find((e) => e.severity === 'critical')!.id;
    expect(db1.setSecurityEventStatus(critId, 'resolved')).toBe(true);
    db1.close();

    const db2 = await AppDatabase.open(dbPath);
    const loaded = db2.listSecurityEvents(50);
    expect(loaded).toHaveLength(2);
    expect(computeSecurityScore(loaded)).toBe(100 - 7);

    // Export formatters verification
    const bundle = {
      schema: 'sinetx/technical-report' as const,
      schemaVersion: 1 as const,
      applicationVersion: '0.9.0',
      generatedAt: '2026-12-07T18:10:00Z',
      hostComputerName: 'TEST-HOST',
      osSummary: 'Windows 10 Pro',
      securityScore: computeSecurityScore(loaded),
      securityEvents: loaded,
      deviceCount: 1,
      onlineDeviceCount: 1,
      devices: [],
      scanHistoryCount: 0,
      recentScans: [],
      topologySummary: { nodeCount: 2, edgeCount: 1 }
    };

    const jsonOut = JSON.parse(serializeTechnicalReportJson(bundle));
    expect(jsonOut.schema).toBe('sinetx/technical-report');
    const datasetOut = JSON.parse(serializeIncidentDatasetJson(loaded, '0.9.0'));
    expect(datasetOut.schema).toBe('sinetx/incident-dataset');
    expect(datasetOut.incidentCount).toBe(2);
    const csvOut = serializeSecurityEventsCsv(loaded);
    expect(csvOut.startsWith('\uFEFFID,LastSeenAt,Severity')).toBe(true);
    const htmlOut = renderTechnicalReportHtml(bundle);
    expect(htmlOut).toContain('<!DOCTYPE html>');
    expect(htmlOut).toContain('MENTOR<span>IUM</span>');

    db2.clearSecurityEvents(true);
    expect(db2.listSecurityEvents(50)).toHaveLength(1);
    db2.clearSecurityEvents(false);
    expect(db2.listSecurityEvents(50)).toHaveLength(0);
    db2.close();
  });
});
