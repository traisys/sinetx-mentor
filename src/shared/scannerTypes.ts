/**
 * Shared types for SiNETx Stage 4 (v0.5.0): Network Scanner & SQLite Device Registry.
 */

export type DeviceCategory =
  | 'server'
  | 'router'
  | 'switch'
  | 'workstation'
  | 'printer'
  | 'mobile'
  | 'iot'
  | 'unknown';

export type ScanPortProfile = 'none' | 'quick' | 'extended';

export type DeviceDiffState = 'new' | 'online' | 'missing';

export interface LocalSubnetSuggestion {
  interfaceName: string;
  ip: string;
  cidr: string;
  hostCount: number;
}

export interface DiscoveredOpenPort {
  port: number;
  service: string;
}

export interface ScannedHostResult {
  ip: string;
  mac: string;
  vendor: string;
  hostname: string;
  rttMs: number | null;
  openPorts: DiscoveredOpenPort[];
  isLocalHost: boolean;
  diffState: DeviceDiffState;
}

export interface NetworkDeviceRecord {
  id: number;
  ip: string;
  mac: string;
  vendor: string;
  hostname: string;
  customName: string;
  deviceType: DeviceCategory;
  notes: string;
  openPorts: DiscoveredOpenPort[];
  firstSeenAt: string;
  lastSeenAt: string;
  lastStatus: 'online' | 'offline';
  isManual: boolean;
}

export interface UpsertDeviceInput {
  id?: number;
  ip: string;
  mac?: string;
  vendor?: string;
  hostname?: string;
  customName?: string;
  deviceType?: DeviceCategory;
  notes?: string;
  isManual?: boolean;
}

export interface ScanHistoryRecord {
  id: number;
  startedAt: string;
  completedAt: string;
  targetRange: string;
  hostsScanned: number;
  hostsOnline: number;
  newDevices: number;
  missingDevices: number;
  results: ScannedHostResult[];
}

export interface ScanStartOptions {
  targetRange: string;
  portProfile: ScanPortProfile;
}

export interface ScanProgressSnapshot {
  sessionId: string;
  running: boolean;
  targetRange: string;
  scannedCount: number;
  totalCount: number;
  onlineCount: number;
}

export interface ScanStreamEvent {
  sessionId: string;
  kind: 'progress' | 'host' | 'complete' | 'cancelled' | 'error';
  progress?: ScanProgressSnapshot;
  host?: ScannedHostResult;
  historyRecord?: ScanHistoryRecord;
  missingHosts?: ScannedHostResult[];
  error?: string;
}
