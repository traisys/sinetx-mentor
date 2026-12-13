/**
 * Shared types for SiNETx Stage 6c (v0.9.0): Network Security, History & Technical Reports.
 */

import type { ScanHistoryRecord } from './scannerTypes';

export type SecuritySeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type SecurityCategory =
  | 'ip_conflict'
  | 'arp_spoof'
  | 'unknown_device'
  | 'risky_port'
  | 'plaintext_http'
  | 'open_wifi'
  | 'system';

export type SecurityEventStatus = 'open' | 'acknowledged' | 'resolved';

export interface SecurityFindingDraft {
  fingerprint: string;
  severity: SecuritySeverity;
  category: SecurityCategory;
  sourceModule: string;
  title: string;
  description: string;
  recommendation: string;
  affectedEntity: string;
  evidence: Record<string, unknown>;
}

export interface SecurityEventRecord {
  id: number;
  fingerprint: string;
  createdAt: string;
  lastSeenAt: string;
  severity: SecuritySeverity;
  category: SecurityCategory;
  sourceModule: string;
  title: string;
  description: string;
  recommendation: string;
  affectedEntity: string;
  evidence: Record<string, unknown>;
  status: SecurityEventStatus;
  occurrenceCount: number;
}

export interface SecurityAuditSummary {
  auditedAt: string;
  score: number;
  totalOpen: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  newFindingsCount: number;
  events: SecurityEventRecord[];
}

export interface ScanHostChange {
  ip: string;
  beforeMac: string;
  afterMac: string;
  beforeHostname: string;
  afterHostname: string;
  addedPorts: number[];
  removedPorts: number[];
}

export interface ScanComparisonResult {
  baselineId: number;
  targetId: number;
  baselineDate: string;
  targetDate: string;
  addedHosts: Array<{ ip: string; mac: string; vendor: string; hostname: string }>;
  removedHosts: Array<{ ip: string; mac: string; vendor: string; hostname: string }>;
  changedHosts: ScanHostChange[];
  unchangedCount: number;
}

export type TechnicalReportFormat = 'json' | 'csv' | 'html' | 'pdf' | 'incident-dataset';

export interface TechnicalReportBundle {
  schema: 'sinetx/technical-report';
  schemaVersion: 1;
  applicationVersion: string;
  generatedAt: string;
  hostComputerName: string;
  osSummary: string;
  securityScore: number;
  securityEvents: SecurityEventRecord[];
  deviceCount: number;
  onlineDeviceCount: number;
  devices: Array<{
    ip: string;
    mac: string;
    vendor: string;
    name: string;
    deviceType: string;
    status: string;
    openPorts: number[];
    lastSeenAt: string;
  }>;
  scanHistoryCount: number;
  recentScans: Pick<
    ScanHistoryRecord,
    'id' | 'completedAt' | 'targetRange' | 'hostsScanned' | 'hostsOnline' | 'newDevices' | 'missingDevices'
  >[];
  topologySummary: { nodeCount: number; edgeCount: number };
}
