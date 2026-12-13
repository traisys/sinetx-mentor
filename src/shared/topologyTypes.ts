/**
 * Shared types for SiNETx Stage 6a (v0.7.0): Interactive Network Topology Map.
 */

import type { DeviceCategory } from './scannerTypes';

export type TopologyLinkType = 'uplink' | 'ethernet' | 'wifi' | 'fiber' | 'vpn';

export type TopologyLayoutPreset = 'subnet' | 'radial' | 'grid';

export type TopologyNodeStatus = 'online' | 'offline' | 'unknown';

export interface TopologyNodeRecord {
  id: string;
  label: string;
  ip: string;
  mac: string;
  vendor: string;
  deviceType: DeviceCategory;
  subnetGroup: string;
  vlan: string;
  status: TopologyNodeStatus;
  isLocal: boolean;
  notes: string;
  x: number;
  y: number;
}

export interface TopologyEdgeRecord {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  linkType: TopologyLinkType;
}

export interface TopologyGraphSnapshot {
  nodes: TopologyNodeRecord[];
  edges: TopologyEdgeRecord[];
  updatedAt: string;
}

export interface UpsertTopologyNodeInput {
  id?: string;
  label: string;
  ip?: string;
  mac?: string;
  vendor?: string;
  deviceType?: DeviceCategory;
  subnetGroup?: string;
  vlan?: string;
  status?: TopologyNodeStatus;
  isLocal?: boolean;
  notes?: string;
  x?: number;
  y?: number;
}

export interface UpsertTopologyEdgeInput {
  id?: string;
  sourceId: string;
  targetId: string;
  label?: string;
  linkType?: TopologyLinkType;
}

export type TopologyExportFormat = 'svg' | 'json';
