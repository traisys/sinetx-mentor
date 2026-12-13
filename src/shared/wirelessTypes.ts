/**
 * Shared types for SiNETx Stage 6a (v0.7.0): Wireless Analyzer (Wi-Fi Scanner).
 */

export type WirelessStatus = 'ready' | 'no_adapter' | 'service_stopped' | 'location_denied' | 'error';

export type WifiBand = '2.4 GHz' | '5 GHz' | '6 GHz' | 'Unknown';

export type WifiSecurityLevel = 'secure' | 'legacy' | 'open';

export interface WifiInterfaceInfo {
  name: string;
  description: string;
  mac: string;
  state: string;
  ssid: string;
  bssid: string;
  radioType: string;
  authentication: string;
  cipher: string;
  channel: number | null;
  band: WifiBand;
  receiveRateMbps: number | null;
  transmitRateMbps: number | null;
  signalPercent: number | null;
  rssiDbm: number | null;
}

export interface WifiBssidEntry {
  ssid: string;
  isHidden: boolean;
  bssid: string;
  vendor: string;
  networkType: string;
  authentication: string;
  encryption: string;
  securityLevel: WifiSecurityLevel;
  signalPercent: number;
  rssiDbm: number;
  radioType: string;
  band: WifiBand;
  channel: number | null;
  connected: boolean;
}

export interface WifiChannelOccupancy {
  band: '2.4 GHz' | '5 GHz';
  channel: number;
  count: number;
  maxSignalPercent: number;
  ssids: string[];
}

export interface WirelessScanSnapshot {
  collectedAt: string;
  status: WirelessStatus;
  statusMessage: string;
  interfaces: WifiInterfaceInfo[];
  networks: WifiBssidEntry[];
  channelOccupancy24: WifiChannelOccupancy[];
  channelOccupancy5: WifiChannelOccupancy[];
  totalNetworks: number;
  totalBssids: number;
  openNetworkCount: number;
}
