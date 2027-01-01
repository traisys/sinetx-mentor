/**
 * Shared contracts between the Electron main process, the preload bridge and
 * the React renderer (`src/shared`).
 */

import { APP_CONFIG } from './appConfig';
import type {
  CaptureEnvironmentStatus,
  CapturePacketBatchEvent,
  CaptureStartOptions,
  CaptureStatusSnapshot,
  DisplayFilterResult,
  NetworkAdapterInfo,
  OpenPcapResult,
  PacketDissectionResult
} from './captureTypes';
import type {
  ArpTableEntry,
  DashboardTelemetrySnapshot,
  DnsLookupResult,
  IpConfigInterface,
  PingStartOptions,
  PingStreamEvent,
  PortCheckOptions,
  PortCheckResult,
  RouteTableEntry,
  SpeedTestProgressEvent,
  TracerouteStartOptions,
  TracerouteStreamEvent
} from './networkTypes';

import type {
  ConnectionHistoryRecord,
  ConnectionSnapshot
} from './connectionTypes';
import type {
  ApiHistoryRecord,
  ApiRequestOptions,
  ApiResponseResult,
  LocalProxyStatus,
  PcapHttpExtractionResult
} from './httpTypes';
import type {
  KnowledgeEntryRecord,
  KnowledgeImportResult,
  UpsertKnowledgeEntryInput
} from './knowledgeTypes';
import type {
  ConsoleEnvironmentStatus,
  ConsoleHistoryRecord,
  ConsoleRunRequest,
  ConsoleRunResult,
  ConsoleStreamEvent
} from './consoleTypes';
import type {
  CustomWindowsToolRecord,
  UpsertCustomWindowsToolInput,
  WindowsToolBrowseResult,
  WindowsToolItem,
  WindowsToolLaunchResult
} from './windowsToolsTypes';
import type {
  FirewallLiveCheckSnapshot,
  SubsystemLiveCheckKind,
  SubsystemLiveCheckSnapshot
} from './windowsArchitectureTypes';
import type {
  LearningTopicUserState,
  SaveLearningTopicStateInput
} from './learningTrackTypes';
import type {
  AiChatRequest,
  AiChatResponse,
  AiMentorSettingsView,
  AiModelsListResult,
  AiTestConnectionResult,
  LoupeCaptureRect,
  LoupeCaptureResult,
  MentorChatSessionRecord,
  MentorChatSessionSummary,
  MentorDatasetExportFormat,
  MentorWikiEntry,
  SaveAiMentorSettingsInput,
  SaveMentorSessionInput,
  UpsertMentorWikiInput
} from './aiTypes';
import type {
  LocalSubnetSuggestion,
  NetworkDeviceRecord,
  ScanHistoryRecord,
  ScanProgressSnapshot,
  ScanStartOptions,
  ScanStreamEvent,
  UpsertDeviceInput
} from './scannerTypes';
import type {
  SecurityAuditSummary,
  SecurityEventStatus,
  TechnicalReportBundle,
  TechnicalReportFormat
} from './securityTypes';
import type {
  TopologyEdgeRecord,
  TopologyExportFormat,
  TopologyGraphSnapshot,
  TopologyLayoutPreset,
  TopologyNodeRecord,
  UpsertTopologyEdgeInput,
  UpsertTopologyNodeInput
} from './topologyTypes';
import type { WirelessScanSnapshot } from './wirelessTypes';

export const APP_VERSION = APP_CONFIG.version;
export const APP_NAME = APP_CONFIG.appName;

export type ExecutionMode = 'Development' | 'Production';

export type AppLanguage = 'en' | 'ru';

export type DiagnosticStatus = 'NOT TESTED' | 'RUNNING' | 'PASSED' | 'FAILED';

export type DiagnosticId =
  | 'electronRuntime'
  | 'ipc'
  | 'sqlite'
  | 'powershell'
  | 'json'
  | 'captureEngine';

export interface SystemInformation {
  osName: string;
  osVersion: string;
  computerName: string;
  architecture: string;
  processorModel: string;
  totalRamBytes: number;
  availableRamBytes: number;
  systemDriveFreeBytes: number;
  applicationDriveFreeBytes: number;
  collectedAt: string;
}

export interface RuntimeInformation {
  applicationVersion: string;
  electronVersion: string;
  embeddedNodeVersion: string;
  chromiumVersion: string;
  executionMode: ExecutionMode;
  developmentNodeVersion: string;
  platform: string;
}

export interface DiagnosticResult {
  id: DiagnosticId;
  label: string;
  status: DiagnosticStatus;
  message: string;
  durationMs: number;
}

export interface PersistedState {
  launchCount: number;
  lastLaunchAt: string;
  lastDiagnosticAt: string | null;
  theme: ThemeName;
  language: AppLanguage;
  wiresharkPath: string;
  maxPacketBuffer: number;
}

export type ResolvedTheme = 'light' | 'dark';

export type ThemeName = 'light' | 'dark' | 'system';

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

export interface TestReport {
  schema: typeof APP_CONFIG.reportSchema;
  schemaVersion: 1;
  applicationVersion: string;
  createdAt: string;
  systemInformation: SystemInformation;
  runtimeInformation: RuntimeInformation;
  diagnostics: DiagnosticResult[];
}

export interface AppStateSnapshot {
  system: SystemInformation;
  runtime: RuntimeInformation;
  diagnostics: DiagnosticResult[];
  persisted: PersistedState;
  resolvedTheme: ResolvedTheme;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export interface LoadReportResult extends ActionResult {
  report?: TestReport;
}

export type UnsubscribeFn = () => void;

/**
 * Restricted operations exposed to the renderer through contextBridge.
 * Every invoke method matches an `ipcMain.handle` in `src/main/ipc.ts`, and
 * every event subscription returns a cleanup unsubscribe function.
 */
export interface BavaApi {
  getSystemInformation: () => Promise<SystemInformation>;
  runDiagnosticSuite: () => Promise<DiagnosticResult[]>;
  getPersistedState: () => Promise<PersistedState>;
  setTheme: (theme: ThemeName) => Promise<PersistedState>;
  setLanguage: (language: AppLanguage) => Promise<PersistedState>;
  setWiresharkPath: (directoryPath: string) => Promise<PersistedState>;
  setMaxPacketBuffer: (limit: number) => Promise<PersistedState>;
  saveReport: () => Promise<ActionResult>;
  loadReport: () => Promise<LoadReportResult>;
  getSnapshot: () => Promise<AppStateSnapshot>;
  getCaptureEnvironment: () => Promise<CaptureEnvironmentStatus>;
  listNetworkAdapters: () => Promise<NetworkAdapterInfo[]>;
  startCapture: (options: CaptureStartOptions) => Promise<CaptureStatusSnapshot>;
  stopCapture: () => Promise<CaptureStatusSnapshot>;
  getCaptureStatus: () => Promise<CaptureStatusSnapshot>;
  inspectPacket: (frameNumber: number) => Promise<PacketDissectionResult>;
  applyDisplayFilter: (expression: string) => Promise<DisplayFilterResult>;
  savePcap: () => Promise<ActionResult>;
  openPcap: () => Promise<OpenPcapResult>;
  getDashboardTelemetry: (forceRefresh?: boolean) => Promise<DashboardTelemetrySnapshot>;
  startPing: (options: PingStartOptions) => Promise<{ sessionId: string; host: string }>;
  stopPing: () => Promise<{ ok: boolean }>;
  startTraceroute: (
    options: TracerouteStartOptions
  ) => Promise<{ sessionId: string; host: string }>;
  stopTraceroute: () => Promise<{ ok: boolean }>;
  runDnsLookup: (query: string) => Promise<DnsLookupResult>;
  runPortCheck: (options: PortCheckOptions) => Promise<PortCheckResult>;
  getIpConfiguration: () => Promise<IpConfigInterface[]>;
  getArpTable: () => Promise<ArpTableEntry[]>;
  getRoutingTable: () => Promise<RouteTableEntry[]>;
  startSpeedTest: () => Promise<{ sessionId: string }>;
  stopSpeedTest: () => Promise<{ ok: boolean }>;
  getLocalSubnets: () => Promise<LocalSubnetSuggestion[]>;
  startNetworkScan: (options: ScanStartOptions) => Promise<ScanProgressSnapshot>;
  stopNetworkScan: () => Promise<{ ok: boolean }>;
  listNetworkDevices: () => Promise<NetworkDeviceRecord[]>;
  upsertNetworkDevice: (input: UpsertDeviceInput) => Promise<NetworkDeviceRecord>;
  deleteNetworkDevice: (id: number) => Promise<{ ok: boolean }>;
  listScanHistory: () => Promise<ScanHistoryRecord[]>;
  getConnectionsSnapshot: (forceRefresh?: boolean) => Promise<ConnectionSnapshot>;
  listConnectionHistory: () => Promise<ConnectionHistoryRecord[]>;
  clearConnectionHistory: () => Promise<{ ok: boolean }>;
  scanWirelessNetworks: () => Promise<WirelessScanSnapshot>;
  getTopologyGraph: () => Promise<TopologyGraphSnapshot>;
  importTopologyFromScanner: () => Promise<TopologyGraphSnapshot>;
  applyTopologyLayout: (preset: TopologyLayoutPreset) => Promise<TopologyGraphSnapshot>;
  upsertTopologyNode: (input: UpsertTopologyNodeInput) => Promise<TopologyNodeRecord>;
  moveTopologyNode: (id: string, x: number, y: number) => Promise<{ ok: boolean }>;
  deleteTopologyNode: (id: string) => Promise<{ ok: boolean }>;
  upsertTopologyEdge: (input: UpsertTopologyEdgeInput) => Promise<TopologyEdgeRecord>;
  deleteTopologyEdge: (id: string) => Promise<{ ok: boolean }>;
  exportTopology: (format: TopologyExportFormat) => Promise<ActionResult>;
  sendApiRequest: (options: ApiRequestOptions) => Promise<ApiResponseResult>;
  listApiHistory: () => Promise<ApiHistoryRecord[]>;
  clearApiHistory: () => Promise<{ ok: boolean }>;
  extractHttpFromPcap: () => Promise<PcapHttpExtractionResult>;
  startLocalProxy: (port?: number) => Promise<LocalProxyStatus>;
  stopLocalProxy: () => Promise<LocalProxyStatus>;
  getLocalProxyStatus: () => Promise<LocalProxyStatus>;
  clearLocalProxyEntries: () => Promise<LocalProxyStatus>;
  runSecurityAudit: () => Promise<SecurityAuditSummary>;
  getSecuritySummary: () => Promise<SecurityAuditSummary>;
  setSecurityEventStatus: (id: number, status: SecurityEventStatus) => Promise<{ ok: boolean }>;
  clearSecurityEvents: (onlyResolved?: boolean) => Promise<{ ok: boolean }>;
  getTechnicalReportBundle: () => Promise<TechnicalReportBundle>;
  exportTechnicalReport: (format: TechnicalReportFormat) => Promise<ActionResult>;
  listKnowledgeEntries: () => Promise<KnowledgeEntryRecord[]>;
  upsertKnowledgeEntry: (input: UpsertKnowledgeEntryInput) => Promise<KnowledgeEntryRecord>;
  deleteKnowledgeEntry: (id: string) => Promise<{ ok: boolean }>;
  toggleKnowledgeFavorite: (id: string) => Promise<{ isFavorite: boolean }>;
  exportKnowledgeBase: () => Promise<ActionResult>;
  importKnowledgeBase: () => Promise<KnowledgeImportResult>;
  getConsoleStatus: () => Promise<ConsoleEnvironmentStatus>;
  runConsoleCommand: (request: ConsoleRunRequest) => Promise<ConsoleRunResult>;
  stopConsoleCommand: () => Promise<{ ok: boolean; stoppedRunId: string | null }>;
  runConsoleElevated: (request: ConsoleRunRequest) => Promise<ConsoleRunResult>;
  listConsoleHistory: () => Promise<ConsoleHistoryRecord[]>;
  clearConsoleHistory: () => Promise<{ ok: boolean }>;
  listWindowsTools: () => Promise<WindowsToolItem[]>;
  launchWindowsTool: (id: string, asAdmin?: boolean) => Promise<WindowsToolLaunchResult>;
  toggleWindowsToolFavorite: (id: string) => Promise<{ isFavorite: boolean }>;
  upsertCustomWindowsTool: (input: UpsertCustomWindowsToolInput) => Promise<CustomWindowsToolRecord>;
  deleteCustomWindowsTool: (id: string) => Promise<{ ok: boolean }>;
  browseWindowsToolTarget: () => Promise<WindowsToolBrowseResult>;
  getAiMentorSettings: () => Promise<AiMentorSettingsView>;
  saveAiMentorSettings: (input: SaveAiMentorSettingsInput) => Promise<AiMentorSettingsView>;
  listAiModels: () => Promise<AiModelsListResult>;
  testAiConnection: () => Promise<AiTestConnectionResult>;
  sendAiChat: (request: AiChatRequest) => Promise<AiChatResponse>;
  captureLoupeRegion: (rect: LoupeCaptureRect) => Promise<LoupeCaptureResult>;
  listMentorWiki: () => Promise<MentorWikiEntry[]>;
  upsertMentorWiki: (input: UpsertMentorWikiInput) => Promise<MentorWikiEntry>;
  deleteMentorWiki: (id: string) => Promise<{ ok: boolean }>;
  toggleMentorWikiFavorite: (id: string) => Promise<{ isFavorite: boolean }>;
  listMentorHistory: () => Promise<MentorChatSessionSummary[]>;
  getMentorHistorySession: (id: string) => Promise<MentorChatSessionRecord | null>;
  saveMentorHistorySession: (input: SaveMentorSessionInput) => Promise<MentorChatSessionSummary>;
  deleteMentorHistorySession: (id: string) => Promise<{ ok: boolean }>;
  exportMentorDataset: (format: MentorDatasetExportFormat) => Promise<ActionResult>;
  runFirewallLiveCheck: () => Promise<FirewallLiveCheckSnapshot>;
  runSubsystemLiveCheck: (kind: SubsystemLiveCheckKind) => Promise<SubsystemLiveCheckSnapshot>;
  listLearningTrackStates: () => Promise<LearningTopicUserState[]>;
  saveLearningTrackState: (input: SaveLearningTopicStateInput) => Promise<LearningTopicUserState>;
  onCapturePackets: (listener: (event: CapturePacketBatchEvent) => void) => UnsubscribeFn;
  onCaptureState: (listener: (status: CaptureStatusSnapshot) => void) => UnsubscribeFn;
  onPingEvent: (listener: (event: PingStreamEvent) => void) => UnsubscribeFn;
  onTracerouteEvent: (listener: (event: TracerouteStreamEvent) => void) => UnsubscribeFn;
  onSpeedTestEvent: (listener: (event: SpeedTestProgressEvent) => void) => UnsubscribeFn;
  onScanEvent: (listener: (event: ScanStreamEvent) => void) => UnsubscribeFn;
  onConsoleOutput: (listener: (event: ConsoleStreamEvent) => void) => UnsubscribeFn;
}

declare global {
  interface Window {
    bava: BavaApi;
  }
}
