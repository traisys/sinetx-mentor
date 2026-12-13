/**
 * Shared types for SiNETx Stage 5 (v0.6.0): Connection Monitor & Dashboard Top Applications.
 */

export type ConnectionProtocol = 'TCP' | 'UDP';

export interface ActiveConnectionRow {
  key: string;
  protocol: ConnectionProtocol;
  localAddress: string;
  localPort: number | null;
  remoteAddress: string;
  remotePort: number | null;
  state: string;
  pid: number;
  processName: string;
  service: string;
  isLoopback: boolean;
  isNew: boolean;
}

export interface ProcessNetworkSummary {
  processName: string;
  pids: number[];
  totalSockets: number;
  tcpEstablished: number;
  tcpListening: number;
  udpEndpoints: number;
  uniqueRemoteHosts: number;
}

export interface ConnectionSnapshot {
  collectedAt: string;
  totalCount: number;
  tcpCount: number;
  udpCount: number;
  establishedCount: number;
  listeningCount: number;
  newCount: number;
  connections: ActiveConnectionRow[];
  byApplication: ProcessNetworkSummary[];
}

export interface ConnectionHistoryRecord {
  id: number;
  processName: string;
  pid: number;
  protocol: ConnectionProtocol;
  localPort: number;
  remoteAddress: string;
  remotePort: number;
  service: string;
  firstSeenAt: string;
  lastSeenAt: string;
  hitCount: number;
}
