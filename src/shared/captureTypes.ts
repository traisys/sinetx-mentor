/**
 * Shared types for SiNETx live packet capture, dissection, filtering, stats,
 * and PCAP/PCAPNG file operations (v0.3.0).
 */

export interface CaptureToolStatus {
  found: boolean;
  path: string | null;
  version: string | null;
  error?: string;
}

export interface NpcapStatus {
  installed: boolean;
  running: boolean;
  serviceStatus: string;
  driverDirExists: boolean;
}

export interface CaptureEnvironmentStatus {
  ready: boolean;
  npcap: NpcapStatus;
  tshark: CaptureToolStatus;
  dumpcap: CaptureToolStatus;
  customWiresharkPath: string;
  checkedAt: string;
  summaryError?: string;
}

export type AdapterLinkStatus = 'Up' | 'Disconnected' | 'Loopback' | 'Unknown';

export interface NetworkAdapterInfo {
  /** Capture device identifier passed to tshark/dumpcap (e.g. \Device\NPF_{GUID}). */
  id: string;
  /** 1-based capture interface index reported by dumpcap/tshark -D. */
  captureIndex: number;
  /** Raw capture device name. */
  name: string;
  /** Friendly Windows adapter name (e.g. Ethernet, Ethernet 2). */
  friendlyName: string;
  /** Hardware or driver description. */
  description: string;
  ipv4: string[];
  ipv6: string[];
  mac: string | null;
  status: AdapterLinkStatus;
  linkSpeed: string | null;
  isLoopback: boolean;
}

export interface CapturedPacketSummary {
  no: number;
  timeRelative: number;
  timestampEpoch: number;
  source: string;
  destination: string;
  protocol: string;
  length: number;
  info: string;
  srcMac?: string;
  dstMac?: string;
}

export type CaptureLifecycleState = 'idle' | 'starting' | 'running' | 'stopping' | 'error';

export interface CaptureStatusSnapshot {
  sessionId: string | null;
  state: CaptureLifecycleState;
  interfaceId: string | null;
  adapterLabel: string | null;
  startedAt: string | null;
  totalCaptured: number;
  packetsPerSecond: number;
  lastError: string | null;
  /** True when a backing `.pcapng` or opened `.pcap` file is available for inspection/export. */
  hasCaptureFile: boolean;
  /** Friendly display filename when inspecting an opened offline PCAP/PCAPNG file. */
  openedFileName: string | null;
}

export interface CaptureStartOptions {
  interfaceId: string;
  adapterLabel?: string;
}

export interface CapturePacketBatchEvent {
  sessionId: string;
  packets: CapturedPacketSummary[];
  totalCaptured: number;
  packetsPerSecond: number;
}

export interface PacketDetailNode {
  id: string;
  name: string;
  label: string;
  value: string;
  pos: number;
  size: number;
  children: PacketDetailNode[];
}

export interface PacketDissectionResult {
  ok: boolean;
  frameNumber: number;
  layers: PacketDetailNode[];
  rawBytes: number[];
  byteLength: number;
  error?: string;
}

export interface DisplayFilterResult {
  ok: boolean;
  expression: string;
  matchedFrames: number[];
  error?: string;
}

export interface OpenPcapResult {
  ok: boolean;
  canceled?: boolean;
  fileName?: string;
  packets?: CapturedPacketSummary[];
  totalPackets?: number;
  truncated?: boolean;
  message: string;
}

export interface ProtocolStatRow {
  protocol: string;
  packets: number;
  bytes: number;
  sharePercent: number;
}

export interface EndpointStatRow {
  address: string;
  sentPackets: number;
  receivedPackets: number;
  totalPackets: number;
  totalBytes: number;
}

export interface TrafficStatsSnapshot {
  totalPackets: number;
  totalBytes: number;
  averagePacketBytes: number;
  durationSeconds: number;
  protocols: ProtocolStatRow[];
  topEndpoints: EndpointStatRow[];
}
