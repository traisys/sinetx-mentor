/**
 * Shared types for SiNETx Stage 3 (v0.4.0): Live Network Dashboard & Network Diagnostics.
 */

export interface DashboardInterfaceRow {
  name: string;
  description: string;
  status: string;
  linkSpeed: string | null;
  mac: string | null;
  ipv4: string[];
  ipv6: string[];
  gateway: string | null;
}

export interface DashboardTelemetrySnapshot {
  collectedAt: string;
  rxBytesTotal: number;
  txBytesTotal: number;
  downloadBps: number;
  uploadBps: number;
  errorsTotal: number;
  discardsTotal: number;
  tcpTotal: number;
  tcpEstablished: number;
  tcpListening: number;
  arpDynamicCount: number;
  defaultGateway: string | null;
  activeInterfacesCount: number;
  totalInterfacesCount: number;
  interfaces: DashboardInterfaceRow[];
}

export interface PingStartOptions {
  host: string;
  continuous: boolean;
  count?: number;
}

export interface PingSample {
  seq: number;
  timestamp: string;
  host: string;
  ip: string | null;
  bytes: number | null;
  rttMs: number | null;
  ttl: number | null;
  status: 'reply' | 'timeout' | 'unreachable';
  rawLine: string;
}

export interface PingStreamEvent {
  sessionId: string;
  kind: 'sample' | 'done' | 'error';
  sample?: PingSample;
  error?: string;
}

export interface TracerouteStartOptions {
  host: string;
  maxHops?: number;
  resolveHostnames?: boolean;
}

export interface TracerouteHop {
  hop: number;
  rtt1Ms: number | null;
  rtt2Ms: number | null;
  rtt3Ms: number | null;
  address: string;
  timedOut: boolean;
  rawLine: string;
}

export interface TracerouteStreamEvent {
  sessionId: string;
  kind: 'hop' | 'done' | 'error';
  hop?: TracerouteHop;
  error?: string;
}

export type DnsRecordType = 'A' | 'AAAA' | 'MX' | 'NS' | 'TXT' | 'CNAME' | 'PTR';

export interface DnsRecordEntry {
  type: DnsRecordType;
  value: string;
  priority?: number;
}

export interface DnsLookupResult {
  ok: boolean;
  query: string;
  mode: 'forward' | 'reverse';
  durationMs: number;
  records: DnsRecordEntry[];
  error?: string;
}

export interface PortCheckOptions {
  host: string;
  portsSpec: string;
  timeoutMs?: number;
}

export interface PortCheckItem {
  port: number;
  service: string;
  status: 'open' | 'closed' | 'timeout';
  latencyMs: number;
}

export interface PortCheckResult {
  ok: boolean;
  host: string;
  durationMs: number;
  results: PortCheckItem[];
  error?: string;
}

export interface IpConfigInterface {
  name: string;
  description: string;
  status: string;
  mac: string | null;
  linkSpeed: string | null;
  dhcpEnabled: boolean | null;
  ipv4: string[];
  ipv6: string[];
  defaultGateway: string[];
  dnsServers: string[];
}

export interface ArpTableEntry {
  interfaceIp: string;
  ipAddress: string;
  macAddress: string;
  type: string;
}

export interface RouteTableEntry {
  destinationPrefix: string;
  nextHop: string;
  interfaceAlias: string;
  routeMetric: number;
  addressFamily: 'IPv4' | 'IPv6';
}

export type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'done' | 'error';

export interface SpeedTestProgressEvent {
  sessionId: string;
  phase: SpeedTestPhase;
  pingMs: number | null;
  downloadMbps: number | null;
  uploadMbps: number | null;
  progressPercent: number;
  serverLabel?: string;
  completedAt?: string;
  error?: string;
}
