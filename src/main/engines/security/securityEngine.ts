import os from 'node:os';
import type { AppDatabase } from '../../database';
import type { ConnectionMonitorEngine } from '../connections';
import type { NetworkDiagnosticsManager } from '../network';
import { extractHttpAndTlsFromPcap } from '../http';
import { computeSecurityScore, evaluateSecurityFindings } from '../../../shared/securityRules';
import type {
  SecurityAuditSummary,
  SecurityEventRecord,
  TechnicalReportBundle
} from '../../../shared/securityTypes';

export class SecurityAuditEngine {
  buildSummary(events: SecurityEventRecord[], newFindingsCount = 0): SecurityAuditSummary {
    const open = events.filter((e) => e.status === 'open');
    return {
      auditedAt: new Date().toISOString(),
      score: computeSecurityScore(events),
      totalOpen: open.length,
      criticalCount: open.filter((e) => e.severity === 'critical').length,
      highCount: open.filter((e) => e.severity === 'high').length,
      mediumCount: open.filter((e) => e.severity === 'medium').length,
      lowCount: open.filter((e) => e.severity === 'low').length,
      newFindingsCount,
      events
    };
  }

  async runAudit(deps: {
    database: AppDatabase;
    networkDiagnostics: NetworkDiagnosticsManager | null;
    connectionMonitor: ConnectionMonitorEngine | null;
    activePcapPath: string | null;
  }): Promise<SecurityAuditSummary> {
    const [arpEntries, connSnap, pcapHttp] = await Promise.all([
      deps.networkDiagnostics
        ? deps.networkDiagnostics.getArpTable().catch(() => [])
        : Promise.resolve([]),
      deps.connectionMonitor
        ? deps.connectionMonitor.collect(null, false).catch(() => null)
        : Promise.resolve(null),
      deps.activePcapPath
        ? extractHttpAndTlsFromPcap(
            deps.activePcapPath,
            deps.database.getState().wiresharkPath
          ).catch(() => null)
        : Promise.resolve(null)
    ]);

    const devices = deps.database.listNetworkDevices();
    const apiHistory = deps.database.listApiHistory(100);
    const plaintextPcapHttpCount = pcapHttp?.ok ? pcapHttp.httpEntries.length : 0;

    const drafts = evaluateSecurityFindings({
      arpEntries,
      devices,
      connections: connSnap?.connections ?? [],
      apiHistory,
      plaintextPcapHttpCount
    });

    const timestamp = new Date().toISOString();
    const { newCount, events } = deps.database.upsertSecurityFindings(drafts, timestamp);
    return this.buildSummary(events, newCount);
  }

  buildTechnicalReportBundle(
    database: AppDatabase,
    appVersion: string,
    osSummary?: string
  ): TechnicalReportBundle {
    const events = database.listSecurityEvents(200);
    const devices = database.listNetworkDevices();
    const scans = database.listScanHistory(20);
    const topo = database.getTopologyGraph();

    return {
      schema: 'sinetx/technical-report',
      schemaVersion: 1,
      applicationVersion: appVersion,
      generatedAt: new Date().toISOString(),
      hostComputerName: os.hostname(),
      osSummary: osSummary || `${os.type()} ${os.release()} (${os.arch()})`,
      securityScore: computeSecurityScore(events),
      securityEvents: events,
      deviceCount: devices.length,
      onlineDeviceCount: devices.filter((d) => d.lastStatus === 'online').length,
      devices: devices.map((d) => ({
        ip: d.ip,
        mac: d.mac,
        vendor: d.vendor,
        name: d.customName || d.hostname || '',
        deviceType: d.deviceType,
        status: d.lastStatus,
        openPorts: d.openPorts.map((p) => p.port),
        lastSeenAt: d.lastSeenAt
      })),
      scanHistoryCount: scans.length,
      recentScans: scans.map((s) => ({
        id: s.id,
        completedAt: s.completedAt,
        targetRange: s.targetRange,
        hostsScanned: s.hostsScanned,
        hostsOnline: s.hostsOnline,
        newDevices: s.newDevices,
        missingDevices: s.missingDevices
      })),
      topologySummary: {
        nodeCount: topo.nodes.length,
        edgeCount: topo.edges.length
      }
    };
  }
}
