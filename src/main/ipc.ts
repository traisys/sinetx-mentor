import { BrowserWindow, app, dialog, ipcMain, nativeTheme, shell } from 'electron';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { AppDatabase } from './database';
import { runDiagnosticSuite } from './diagnostics';
import {
  CaptureManager,
  detectCaptureEnvironment,
  listCaptureAdapters
} from './engines/capture';
import {
  NetworkDiagnosticsManager,
  NetworkTelemetryCollector,
  SpeedTestEngine
} from './engines/network';
import { NetworkScannerManager, detectLocalSubnets } from './engines/scanner';
import { ConnectionMonitorEngine } from './engines/connections';
import { TopologyManager } from './engines/topology';
import { WirelessAnalyzerEngine } from './engines/wireless';
import {
  LocalHttpProxyServer,
  executeApiRequest,
  extractHttpAndTlsFromPcap
} from './engines/http';
import { SecurityAuditEngine, renderHtmlToPdfBuffer } from './engines/security';
import { PowerShellConsoleEngine } from './engines/console';
import { WindowsToolsEngine } from './engines/windowsTools';
import { runFirewallLiveCheck, runSubsystemLiveCheck } from './engines/windowsExplorer';
import { registerAiMentorIpcHandlers } from './engines/ai';
import { appendDiagnosticLog, appendLog } from './log';
import { runPowerShellDiagnostic } from './powershell';
import { collectSystemInformation } from './systemInfo';
import { APP_CONFIG } from '../shared/appConfig';
import {
  clampMaxPacketBuffer,
  validateInterfaceId,
  validateWiresharkDir
} from '../shared/captureParsers';
import type {
  CaptureEnvironmentStatus,
  CaptureStartOptions,
  CaptureStatusSnapshot,
  DisplayFilterResult,
  NetworkAdapterInfo,
  OpenPcapResult,
  PacketDissectionResult
} from '../shared/captureTypes';
import { validateDisplayFilter, validateFrameNumber } from '../shared/packetDissector';
import {
  sanitizeHttpHeaders,
  sanitizeHttpMethod,
  sanitizeProxyPort,
  validateHttpUrl
} from '../shared/httpParsers';
import type { ApiRequestOptions } from '../shared/httpTypes';
import type { KnowledgeImportResult, UpsertKnowledgeEntryInput } from '../shared/knowledgeTypes';
import { parseKnowledgeImportText, serializeKnowledgeExport } from '../shared/knowledgeUtils';
import type { ConsoleRunRequest } from '../shared/consoleTypes';
import {
  normalizeConsoleCommand,
  sanitizeConsoleShell,
  sanitizeConsoleTimeout
} from '../shared/consoleUtils';
import type {
  UpsertCustomWindowsToolInput,
  WindowsToolBrowseResult
} from '../shared/windowsToolsTypes';
import {
  renderTechnicalReportHtml,
  serializeIncidentDatasetJson,
  serializeSecurityEventsCsv,
  serializeTechnicalReportJson
} from '../shared/reportExporters';
import { VALID_SECURITY_STATUSES } from '../shared/securityRules';
import type { SecurityEventStatus, TechnicalReportFormat } from '../shared/securityTypes';
import { validateHostOrIp } from '../shared/networkParsers';
import type {
  PingStartOptions,
  PortCheckOptions,
  TracerouteStartOptions
} from '../shared/networkTypes';
import { ipv4ToInt, parseScanTargetRange } from '../shared/scannerParsers';
import type {
  ScanPortProfile,
  ScanStartOptions,
  UpsertDeviceInput
} from '../shared/scannerTypes';
import {
  VALID_LAYOUT_PRESETS,
  renderTopologySvg,
  serializeTopologyJson
} from '../shared/topologyLayout';
import type {
  TopologyLayoutPreset,
  UpsertTopologyEdgeInput,
  UpsertTopologyNodeInput
} from '../shared/topologyTypes';
import { createPendingDiagnostics } from '../shared/diagnostics';
import { IPC_CHANNELS, IPC_EVENTS } from '../shared/ipcChannels';
import { isValidSubsystemLiveCheckKind } from '../shared/windowsArchitectureTypes';
import { THEME_COLORS } from '../shared/themeColors';
import { APP_VERSION } from '../shared/types';
import type {
  ActionResult,
  AppLanguage,
  AppStateSnapshot,
  DiagnosticResult,
  LoadReportResult,
  PersistedState,
  ResolvedTheme,
  RuntimeInformation,
  SystemInformation,
  TestReport,
  ThemeName
} from '../shared/types';
import { MAX_REPORT_BYTES, buildReport, parseReportText, serializeReport } from '../shared/report';

let database: AppDatabase | null = null;
let lastDiagnostics: DiagnosticResult[] = createPendingDiagnostics();
let snapshotState: SystemInformation | null = null;
let captureManager: CaptureManager | null = null;
let telemetryCollector: NetworkTelemetryCollector | null = null;
let networkDiagnostics: NetworkDiagnosticsManager | null = null;
let speedTestEngine: SpeedTestEngine | null = null;
let networkScanner: NetworkScannerManager | null = null;
let connectionMonitor: ConnectionMonitorEngine | null = null;
let wirelessAnalyzer: WirelessAnalyzerEngine | null = null;
let topologyManager: TopologyManager | null = null;
let localProxy: LocalHttpProxyServer | null = null;
let securityEngine: SecurityAuditEngine | null = null;
let consoleEngine: PowerShellConsoleEngine | null = null;
let windowsToolsEngine: WindowsToolsEngine | null = null;

function db(): AppDatabase {
  if (!database) throw new Error('Database is not initialised.');
  return database;
}

export function runtimeInformation(): RuntimeInformation {
  return {
    applicationVersion: app.getVersion() || APP_VERSION,
    electronVersion: process.versions.electron ?? 'unknown',
    embeddedNodeVersion: process.versions.node ?? 'unknown',
    chromiumVersion: process.versions.chrome ?? 'unknown',
    executionMode: app.isPackaged ? 'Production' : 'Development',
    developmentNodeVersion:
      process.env.BAVA_DEV_NODE_VERSION ?? 'not available in packaged app',
    platform: process.platform
  };
}

async function refreshSystemInformation(): Promise<SystemInformation> {
  snapshotState = await collectSystemInformation(app.getAppPath());
  return snapshotState;
}

function emptySystemInformation(): SystemInformation {
  return {
    osName: '',
    osVersion: '',
    computerName: '',
    architecture: '',
    processorModel: '',
    totalRamBytes: 0,
    availableRamBytes: 0,
    systemDriveFreeBytes: 0,
    applicationDriveFreeBytes: 0,
    collectedAt: ''
  };
}

export const TITLE_BAR_HEIGHT = APP_CONFIG.window.titleBarHeight;

export function resolveTheme(preference: ThemeName): ResolvedTheme {
  if (preference === 'system') {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  }
  return preference;
}

export function applyWindowTheme(window: BrowserWindow | null, preference: ThemeName): ResolvedTheme {
  nativeTheme.themeSource = preference;
  const resolved = resolveTheme(preference);
  if (window && !window.isDestroyed()) {
    const colors = THEME_COLORS[resolved];
    window.setBackgroundColor(colors.background);
    window.setTitleBarOverlay({
      color: colors.titleBar,
      symbolColor: colors.foreground,
      height: TITLE_BAR_HEIGHT
    });
  }
  return resolved;
}

function snapshot(): AppStateSnapshot {
  const persisted = db().getState();
  return {
    system: snapshotState ?? emptySystemInformation(),
    runtime: runtimeInformation(),
    diagnostics: lastDiagnostics,
    persisted,
    resolvedTheme: resolveTheme(persisted.theme)
  };
}

export function setDatabase(instance: AppDatabase | null): void {
  database = instance;
}

export function closeDatabase(): void {
  database?.close();
  database = null;
}

export async function shutdownCapture(): Promise<void> {
  await Promise.all([
    captureManager ? captureManager.shutdown() : Promise.resolve(),
    networkDiagnostics ? networkDiagnostics.shutdown() : Promise.resolve(),
    speedTestEngine ? speedTestEngine.shutdown() : Promise.resolve(),
    networkScanner ? networkScanner.shutdown() : Promise.resolve(),
    localProxy ? localProxy.stop() : Promise.resolve(),
    consoleEngine ? consoleEngine.shutdown() : Promise.resolve()
  ]);
}

export function shutdownCaptureSync(): void {
  captureManager?.shutdownSync();
  networkDiagnostics?.shutdownSync();
  speedTestEngine?.shutdownSync();
  networkScanner?.shutdownSync();
  localProxy?.shutdownSync();
  consoleEngine?.shutdownSync();
}

/** Restricted, argument-validated IPC surface. */
export function registerIpcHandlers(getWindow: () => BrowserWindow | null): void {
  captureManager = new CaptureManager({
    onPackets: (batch) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.capturePackets, batch);
      }
    },
    onState: (status) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.captureState, status);
      }
    },
    onLog: (message) => appendLog(message)
  });

  telemetryCollector = new NetworkTelemetryCollector();
  networkDiagnostics = new NetworkDiagnosticsManager({
    onPingEvent: (event) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.netPingEvent, event);
      }
    },
    onTracerouteEvent: (event) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.netTracerouteEvent, event);
      }
    },
    onLog: (message) => appendLog(message)
  });

  speedTestEngine = new SpeedTestEngine({
    onEvent: (event) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.netSpeedTestEvent, event);
      }
    },
    onLog: (message) => appendLog(message)
  });

  networkScanner = new NetworkScannerManager({
    onEvent: (event) => {
      const win = getWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_EVENTS.scannerEvent, event);
      }
    },
    onLog: (message) => appendLog(message)
  });

  connectionMonitor = new ConnectionMonitorEngine();
  wirelessAnalyzer = new WirelessAnalyzerEngine();
  windowsToolsEngine = new WindowsToolsEngine({
    openExternalUri: (uri) => shell.openExternal(uri),
    openPath: (targetPath) => shell.openPath(targetPath)
  });
  consoleEngine = new PowerShellConsoleEngine({
    getExtraPathDirs: () => {
      const dirs: string[] = [];
      try {
        const configured = database?.getState().wiresharkPath?.trim();
        if (configured) dirs.push(configured);
      } catch {
        // Ignore if database unavailable
      }
      dirs.push('C:\\Program Files\\Wireshark', 'C:\\Program Files (x86)\\Wireshark');
      return dirs;
    }
  });
  topologyManager = new TopologyManager();
  localProxy = new LocalHttpProxyServer({ onLog: (message) => appendLog(message) });
  securityEngine = new SecurityAuditEngine();

  ipcMain.handle(IPC_CHANNELS.systemGet, async () => refreshSystemInformation());

  ipcMain.handle(
    IPC_CHANNELS.diagnosticsRun,
    async (event, probe: unknown): Promise<DiagnosticResult[]> => {
      const ipcProbe =
        event.sender && !event.sender.isDestroyed() && typeof probe === 'string' ? probe : null;
      const customPath = db().getState().wiresharkPath;
      const results = await runDiagnosticSuite({
        database: db(),
        electronReady: app.isReady(),
        electronVersion: process.versions.electron ?? '',
        ipcProbe,
        runPowerShell: runPowerShellDiagnostic,
        checkCaptureEnvironment: () => detectCaptureEnvironment(customPath)
      });
      lastDiagnostics = results;
      db().recordDiagnostic();
      appendDiagnosticLog(results);
      return results;
    }
  );

  ipcMain.handle(IPC_CHANNELS.databaseState, async (): Promise<PersistedState> => db().getState());

  ipcMain.handle(
    IPC_CHANNELS.themeSet,
    async (_event, theme: unknown): Promise<PersistedState> => {
      if (theme !== 'light' && theme !== 'dark' && theme !== 'system') {
        throw new Error('Invalid theme value.');
      }
      const next = theme as ThemeName;
      const state = db().setTheme(next);
      applyWindowTheme(getWindow(), next);
      return state;
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.languageSet,
    async (_event, language: unknown): Promise<PersistedState> => {
      if (language !== 'en' && language !== 'ru') {
        throw new Error('Invalid language value.');
      }
      const next = language as AppLanguage;
      const state = db().setLanguage(next);
      appendLog(`UI language updated: ${next}`);
      return state;
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.wiresharkPathSet,
    async (_event, directoryPath: unknown): Promise<PersistedState> => {
      const validated = validateWiresharkDir(directoryPath);
      if (validated === null) {
        throw new Error('Invalid Wireshark directory path.');
      }
      const state = db().setWiresharkPath(validated);
      appendLog(`Wireshark path preference updated: "${validated || 'auto-detect'}"`);
      return state;
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.maxPacketBufferSet,
    async (_event, limit: unknown): Promise<PersistedState> => {
      const safeLimit = clampMaxPacketBuffer(limit);
      const state = db().setMaxPacketBuffer(safeLimit);
      appendLog(`Packet buffer limit updated: ${safeLimit}`);
      return state;
    }
  );

  ipcMain.handle(IPC_CHANNELS.reportSave, async (): Promise<ActionResult> => {
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Save Diagnostic Report',
      defaultPath: `${APP_CONFIG.reportFilePrefix}-${Date.now()}.json`,
      filters: [{ name: 'JSON report', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { ok: false, message: 'Save cancelled.' };
    const report: TestReport = buildReport(
      app.getVersion() || APP_VERSION,
      await refreshSystemInformation(),
      runtimeInformation(),
      lastDiagnostics
    );
    await writeTextFile(filePath, serializeReport(report));
    appendLog(`Report saved: ${filePath} (${report.diagnostics.length} diagnostic results)`);
    return { ok: true, message: `Report saved to ${filePath}` };
  });

  ipcMain.handle(IPC_CHANNELS.reportLoad, async (): Promise<LoadReportResult> => {
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Load Diagnostic Report',
      properties: ['openFile'],
      filters: [{ name: 'JSON report', extensions: ['json'] }]
    });
    if (canceled || filePaths.length === 0) {
      return { ok: false, message: 'Load cancelled.' };
    }
    let text: string;
    try {
      const info = await stat(filePaths[0]);
      if (info.size > MAX_REPORT_BYTES) {
        const error = `Report file is too large (${info.size} bytes; maximum is ${MAX_REPORT_BYTES} bytes).`;
        appendLog(`Report rejected: ${error}`);
        return { ok: false, message: error };
      }
      text = await readFile(filePaths[0], 'utf8');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      appendLog(`Report load failed: ${message}`);
      return { ok: false, message: `Could not read the selected file: ${message}` };
    }
    const result = parseReportText(text);
    if (!result.ok) {
      appendLog(`Report rejected: ${result.error}`);
      return { ok: false, message: result.error };
    }
    appendLog(`Report loaded for viewing: ${filePaths[0]}`);
    return {
      ok: true,
      message: `Report from ${result.report.createdAt} loaded successfully.`,
      report: result.report
    };
  });

  ipcMain.handle(IPC_CHANNELS.appSnapshot, async () => snapshot());

  ipcMain.handle(IPC_CHANNELS.captureEnv, async (): Promise<CaptureEnvironmentStatus> => {
    const customPath = db().getState().wiresharkPath;
    const env = await detectCaptureEnvironment(customPath);
    appendLog(
      `Capture environment checked | ready=${env.ready} | npcap=${env.npcap.serviceStatus} | tshark=${env.tshark.version ?? 'missing'}`
    );
    return env;
  });

  ipcMain.handle(IPC_CHANNELS.captureAdapters, async (): Promise<NetworkAdapterInfo[]> => {
    const customPath = db().getState().wiresharkPath;
    const adapters = await listCaptureAdapters(customPath);
    appendLog(`Network adapters enumerated | count=${adapters.length}`);
    return adapters;
  });

  ipcMain.handle(
    IPC_CHANNELS.captureStart,
    async (_event, rawOptions: unknown): Promise<CaptureStatusSnapshot> => {
      if (!captureManager) throw new Error('Capture manager is not initialised.');
      if (!rawOptions || typeof rawOptions !== 'object') {
        throw new Error('Invalid capture start options.');
      }
      const candidate = rawOptions as Partial<CaptureStartOptions>;
      const validId = validateInterfaceId(candidate.interfaceId);
      if (!validId) {
        throw new Error('Invalid network interface identifier.');
      }
      const label =
        typeof candidate.adapterLabel === 'string'
          ? candidate.adapterLabel.slice(0, 120)
          : validId;
      const customPath = db().getState().wiresharkPath;
      return captureManager.start({ interfaceId: validId, adapterLabel: label }, customPath);
    }
  );

  ipcMain.handle(IPC_CHANNELS.captureStop, async (): Promise<CaptureStatusSnapshot> => {
    if (!captureManager) throw new Error('Capture manager is not initialised.');
    return captureManager.stop();
  });

  ipcMain.handle(IPC_CHANNELS.captureStatus, async (): Promise<CaptureStatusSnapshot> => {
    if (!captureManager) throw new Error('Capture manager is not initialised.');
    return captureManager.getStatus();
  });

  ipcMain.handle(
    IPC_CHANNELS.captureInspect,
    async (_event, rawFrameNo: unknown): Promise<PacketDissectionResult> => {
      if (!captureManager) throw new Error('Capture manager is not initialised.');
      const frameNumber = validateFrameNumber(rawFrameNo);
      if (!frameNumber) {
        return {
          ok: false,
          frameNumber: 0,
          layers: [],
          rawBytes: [],
          byteLength: 0,
          error: 'Invalid frame number.'
        };
      }
      const customPath = db().getState().wiresharkPath;
      return captureManager.inspectPacket(frameNumber, customPath);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.captureFilter,
    async (_event, rawExpr: unknown): Promise<DisplayFilterResult> => {
      if (!captureManager) throw new Error('Capture manager is not initialised.');
      const expr = validateDisplayFilter(rawExpr);
      if (expr === null) {
        return {
          ok: false,
          expression: String(rawExpr ?? ''),
          matchedFrames: [],
          error: 'Invalid display filter expression.'
        };
      }
      const customPath = db().getState().wiresharkPath;
      return captureManager.applyDisplayFilter(expr, customPath);
    }
  );

  ipcMain.handle(IPC_CHANNELS.captureSavePcap, async (): Promise<ActionResult> => {
    if (!captureManager) throw new Error('Capture manager is not initialised.');
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    if (!captureManager.getActiveCaptureFilePath()) {
      return { ok: false, message: 'No capture data is available to save.' };
    }
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Save Capture File',
      defaultPath: `mentorium-capture-${Date.now()}.pcapng`,
      filters: [
        { name: 'Wireshark / PCAPNG Capture', extensions: ['pcapng'] },
        { name: 'Legacy PCAP Capture', extensions: ['pcap'] }
      ]
    });
    if (canceled || !filePath) {
      return { ok: false, message: 'Save cancelled.' };
    }
    const customPath = db().getState().wiresharkPath;
    return captureManager.saveActivePcap(filePath, customPath);
  });

  ipcMain.handle(IPC_CHANNELS.captureOpenPcap, async (): Promise<OpenPcapResult> => {
    if (!captureManager) throw new Error('Capture manager is not initialised.');
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Open Capture File',
      properties: ['openFile'],
      filters: [{ name: 'Packet Captures (*.pcapng, *.pcap, *.cap)', extensions: ['pcapng', 'pcap', 'cap'] }]
    });
    if (canceled || filePaths.length === 0) {
      return { ok: false, canceled: true, message: 'Open cancelled.' };
    }
    const state = db().getState();
    return captureManager.openPcapFile(filePaths[0], state.maxPacketBuffer, state.wiresharkPath);
  });

  ipcMain.handle(IPC_CHANNELS.netDashboard, async (_event, forceRefresh: unknown) => {
    if (!telemetryCollector) throw new Error('Telemetry collector is not initialised.');
    return telemetryCollector.collect(Boolean(forceRefresh));
  });

  ipcMain.handle(IPC_CHANNELS.netPingStart, async (_event, rawOptions: unknown) => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    if (!rawOptions || typeof rawOptions !== 'object') {
      throw new Error('Invalid ping options.');
    }
    const candidate = rawOptions as Partial<PingStartOptions>;
    const host = validateHostOrIp(candidate.host);
    if (!host) throw new Error('Invalid hostname or IP address.');
    return networkDiagnostics.startPing({
      host,
      continuous: Boolean(candidate.continuous),
      count: typeof candidate.count === 'number' ? candidate.count : 4
    });
  });

  ipcMain.handle(IPC_CHANNELS.netPingStop, async () => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    return networkDiagnostics.stopPing();
  });

  ipcMain.handle(IPC_CHANNELS.netTracerouteStart, async (_event, rawOptions: unknown) => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    if (!rawOptions || typeof rawOptions !== 'object') {
      throw new Error('Invalid traceroute options.');
    }
    const candidate = rawOptions as Partial<TracerouteStartOptions>;
    const host = validateHostOrIp(candidate.host);
    if (!host) throw new Error('Invalid hostname or IP address.');
    return networkDiagnostics.startTraceroute({
      host,
      maxHops: typeof candidate.maxHops === 'number' ? candidate.maxHops : 20,
      resolveHostnames: Boolean(candidate.resolveHostnames)
    });
  });

  ipcMain.handle(IPC_CHANNELS.netTracerouteStop, async () => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    return networkDiagnostics.stopTraceroute();
  });

  ipcMain.handle(IPC_CHANNELS.netDnsLookup, async (_event, rawQuery: unknown) => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    const query = validateHostOrIp(rawQuery);
    if (!query) throw new Error('Invalid hostname or IP address.');
    return networkDiagnostics.runDnsLookup(query);
  });

  ipcMain.handle(IPC_CHANNELS.netPortCheck, async (_event, rawOptions: unknown) => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    if (!rawOptions || typeof rawOptions !== 'object') {
      throw new Error('Invalid port check options.');
    }
    const candidate = rawOptions as Partial<PortCheckOptions>;
    const host = validateHostOrIp(candidate.host);
    if (!host) throw new Error('Invalid hostname or IP address.');
    return networkDiagnostics.runPortCheck({
      host,
      portsSpec: String(candidate.portsSpec ?? ''),
      timeoutMs: typeof candidate.timeoutMs === 'number' ? candidate.timeoutMs : 1500
    });
  });

  ipcMain.handle(IPC_CHANNELS.netIpConfig, async () => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    return networkDiagnostics.getIpConfiguration();
  });

  ipcMain.handle(IPC_CHANNELS.netArpTable, async () => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    return networkDiagnostics.getArpTable();
  });

  ipcMain.handle(IPC_CHANNELS.netRoutingTable, async () => {
    if (!networkDiagnostics) throw new Error('Network diagnostics manager is not initialised.');
    return networkDiagnostics.getRoutingTable();
  });

  ipcMain.handle(IPC_CHANNELS.netSpeedTestStart, async () => {
    if (!speedTestEngine) throw new Error('Speed test engine is not initialised.');
    return speedTestEngine.start();
  });

  ipcMain.handle(IPC_CHANNELS.netSpeedTestStop, async () => {
    if (!speedTestEngine) throw new Error('Speed test engine is not initialised.');
    return speedTestEngine.stop();
  });

  ipcMain.handle(IPC_CHANNELS.scannerSubnets, async () => detectLocalSubnets());

  ipcMain.handle(IPC_CHANNELS.scannerStart, async (_event, rawOptions: unknown) => {
    if (!networkScanner) throw new Error('Network scanner is not initialised.');
    if (!rawOptions || typeof rawOptions !== 'object') {
      throw new Error('Invalid scan options.');
    }
    const candidate = rawOptions as Partial<ScanStartOptions>;
    const parsed = parseScanTargetRange(candidate.targetRange);
    if (!parsed.ok) throw new Error(parsed.error);
    const portProfile: ScanPortProfile =
      candidate.portProfile === 'quick' || candidate.portProfile === 'extended'
        ? candidate.portProfile
        : 'none';
    return networkScanner.startScan(
      { targetRange: parsed.normalizedRange, portProfile },
      db()
    );
  });

  ipcMain.handle(IPC_CHANNELS.scannerStop, async () => {
    if (!networkScanner) throw new Error('Network scanner is not initialised.');
    return networkScanner.stopScan();
  });

  ipcMain.handle(IPC_CHANNELS.scannerDevicesList, async () => db().listNetworkDevices());

  ipcMain.handle(IPC_CHANNELS.scannerDevicesUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid device payload.');
    }
    const candidate = rawInput as Partial<UpsertDeviceInput>;
    if (ipv4ToInt(String(candidate.ip ?? '')) === null) {
      throw new Error('Invalid device IPv4 address.');
    }
    return db().upsertNetworkDevice({
      id: typeof candidate.id === 'number' ? candidate.id : undefined,
      ip: String(candidate.ip),
      mac: typeof candidate.mac === 'string' ? candidate.mac : undefined,
      vendor: typeof candidate.vendor === 'string' ? candidate.vendor : undefined,
      hostname: typeof candidate.hostname === 'string' ? candidate.hostname : undefined,
      customName: typeof candidate.customName === 'string' ? candidate.customName : undefined,
      deviceType: candidate.deviceType,
      notes: typeof candidate.notes === 'string' ? candidate.notes : undefined,
      isManual: Boolean(candidate.isManual)
    });
  });

  ipcMain.handle(IPC_CHANNELS.scannerDevicesDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'number' || !Number.isInteger(rawId) || rawId <= 0) {
      throw new Error('Invalid device ID.');
    }
    return { ok: db().deleteNetworkDevice(rawId) };
  });

  ipcMain.handle(IPC_CHANNELS.scannerHistoryList, async () => db().listScanHistory(30));

  ipcMain.handle(IPC_CHANNELS.connectionsSnapshot, async (_event, forceRefresh: unknown) => {
    if (!connectionMonitor) throw new Error('Connection monitor is not initialised.');
    return connectionMonitor.collect(db(), Boolean(forceRefresh));
  });

  ipcMain.handle(IPC_CHANNELS.connectionsHistoryList, async () => db().listConnectionHistory(200));

  ipcMain.handle(IPC_CHANNELS.connectionsHistoryClear, async () => {
    db().clearConnectionHistory();
    appendLog('Connection history cleared.');
    return { ok: true };
  });

  ipcMain.handle(IPC_CHANNELS.wirelessScan, async () => {
    if (!wirelessAnalyzer) throw new Error('Wireless analyzer is not initialised.');
    const snap = await wirelessAnalyzer.scan();
    appendLog(
      `Wireless scan completed | status=${snap.status} | interfaces=${snap.interfaces.length} | bssids=${snap.totalBssids}`
    );
    return snap;
  });

  ipcMain.handle(IPC_CHANNELS.topologyGet, async () => db().getTopologyGraph());

  ipcMain.handle(IPC_CHANNELS.topologyImport, async () => {
    if (!topologyManager) throw new Error('Topology manager is not initialised.');
    const graph = await topologyManager.importFromScanner(
      db(),
      networkDiagnostics
        ? async () => {
            const cfgs = await networkDiagnostics!.getIpConfiguration();
            return cfgs.map((c) => ({
              name: c.name,
              ipv4: c.ipv4,
              mac: c.mac,
              gateway: c.defaultGateway[0] ?? null
            }));
          }
        : undefined
    );
    appendLog(`Topology auto-imported | nodes=${graph.nodes.length} | edges=${graph.edges.length}`);
    return graph;
  });

  ipcMain.handle(IPC_CHANNELS.topologyLayout, async (_event, rawPreset: unknown) => {
    if (!topologyManager) throw new Error('Topology manager is not initialised.');
    if (
      typeof rawPreset !== 'string' ||
      !VALID_LAYOUT_PRESETS.includes(rawPreset as TopologyLayoutPreset)
    ) {
      throw new Error('Invalid layout preset.');
    }
    return topologyManager.applyLayout(db(), rawPreset as TopologyLayoutPreset);
  });

  ipcMain.handle(IPC_CHANNELS.topologyNodeUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid node payload.');
    }
    const candidate = rawInput as Partial<UpsertTopologyNodeInput>;
    if (typeof candidate.label !== 'string' || !candidate.label.trim()) {
      throw new Error('Node label is required.');
    }
    return db().upsertTopologyNode({
      id: typeof candidate.id === 'string' ? candidate.id : undefined,
      label: candidate.label,
      ip: typeof candidate.ip === 'string' ? candidate.ip : undefined,
      mac: typeof candidate.mac === 'string' ? candidate.mac : undefined,
      vendor: typeof candidate.vendor === 'string' ? candidate.vendor : undefined,
      deviceType: candidate.deviceType,
      subnetGroup: typeof candidate.subnetGroup === 'string' ? candidate.subnetGroup : undefined,
      vlan: typeof candidate.vlan === 'string' ? candidate.vlan : undefined,
      status: candidate.status,
      isLocal: Boolean(candidate.isLocal),
      notes: typeof candidate.notes === 'string' ? candidate.notes : undefined,
      x: typeof candidate.x === 'number' ? candidate.x : undefined,
      y: typeof candidate.y === 'number' ? candidate.y : undefined
    });
  });

  ipcMain.handle(IPC_CHANNELS.topologyNodeMove, async (_event, rawPayload: unknown) => {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid node move payload.');
    }
    const { id, x, y } = rawPayload as { id?: unknown; x?: unknown; y?: unknown };
    if (typeof id !== 'string' || !id.trim() || typeof x !== 'number' || typeof y !== 'number') {
      throw new Error('Invalid node position payload.');
    }
    return { ok: db().updateTopologyNodePosition(id.trim(), x, y) };
  });

  ipcMain.handle(IPC_CHANNELS.topologyNodeDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new Error('Invalid node ID.');
    }
    return { ok: db().deleteTopologyNode(rawId.trim()) };
  });

  ipcMain.handle(IPC_CHANNELS.topologyEdgeUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid link payload.');
    }
    const candidate = rawInput as Partial<UpsertTopologyEdgeInput>;
    if (
      typeof candidate.sourceId !== 'string' ||
      typeof candidate.targetId !== 'string' ||
      !candidate.sourceId.trim() ||
      !candidate.targetId.trim()
    ) {
      throw new Error('Link requires two distinct node IDs.');
    }
    return db().upsertTopologyEdge({
      id: typeof candidate.id === 'string' ? candidate.id : undefined,
      sourceId: candidate.sourceId,
      targetId: candidate.targetId,
      label: typeof candidate.label === 'string' ? candidate.label : undefined,
      linkType: candidate.linkType
    });
  });

  ipcMain.handle(IPC_CHANNELS.topologyEdgeDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new Error('Invalid link ID.');
    }
    return { ok: db().deleteTopologyEdge(rawId.trim()) };
  });

  ipcMain.handle(IPC_CHANNELS.topologyExport, async (_event, rawFormat: unknown): Promise<ActionResult> => {
    if (rawFormat !== 'svg' && rawFormat !== 'json') {
      throw new Error('Invalid export format.');
    }
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const graph = db().getTopologyGraph();
    if (graph.nodes.length === 0) {
      return { ok: false, message: 'Topology map is empty.' };
    }
    const isSvg = rawFormat === 'svg';
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: isSvg ? 'Export Topology Diagram (SVG)' : 'Export Topology Layout (JSON)',
      defaultPath: `mentorium-topology-${Date.now()}.${isSvg ? 'svg' : 'json'}`,
      filters: isSvg
        ? [{ name: 'Scalable Vector Graphics (*.svg)', extensions: ['svg'] }]
        : [{ name: 'Mentorium Topology JSON (*.json)', extensions: ['json'] }]
    });
    if (canceled || !filePath) {
      return { ok: false, message: 'Export cancelled.' };
    }
    const resolvedTheme = resolveTheme(db().getState().theme);
    const content = isSvg
      ? renderTopologySvg(graph, { title: 'Mentorium — Network Topology', dark: resolvedTheme === 'dark' })
      : serializeTopologyJson(graph);
    await writeTextFile(filePath, content);
    appendLog(`Topology exported (${rawFormat}): ${filePath} (${graph.nodes.length} nodes)`);
    return { ok: true, message: `Topology exported to ${filePath}` };
  });

  ipcMain.handle(IPC_CHANNELS.httpRequestSend, async (_event, rawOptions: unknown) => {
    if (!rawOptions || typeof rawOptions !== 'object') {
      throw new Error('Invalid API request options.');
    }
    const candidate = rawOptions as Partial<ApiRequestOptions>;
    const url = validateHttpUrl(candidate.url);
    if (!url) throw new Error('Invalid HTTP or HTTPS URL.');
    const method = sanitizeHttpMethod(candidate.method);
    const headers = sanitizeHttpHeaders(candidate.headers);
    const body = typeof candidate.body === 'string' ? candidate.body : '';
    const result = await executeApiRequest({
      method,
      url,
      headers,
      body,
      timeoutMs: typeof candidate.timeoutMs === 'number' ? candidate.timeoutMs : 10000,
      graphqlMode: Boolean(candidate.graphqlMode),
      graphqlVariables:
        typeof candidate.graphqlVariables === 'string' ? candidate.graphqlVariables : ''
    });

    db().recordApiHistory({
      executedAt: result.executedAt,
      method: result.requestMethod,
      url: result.requestUrl,
      requestHeaders: headers,
      requestBodyPreview: body,
      statusCode: result.statusCode,
      totalMs: result.timing.totalMs,
      bodyBytes: result.bodyBytes,
      tlsProtocol: result.tls?.protocol ?? '',
      error: result.error ?? ''
    });

    appendLog(
      `API request ${result.requestMethod} ${result.requestUrl} | status=${result.statusCode ?? 'ERR'} | ${result.timing.totalMs}ms`
    );
    return result;
  });

  ipcMain.handle(IPC_CHANNELS.httpHistoryList, async () => db().listApiHistory(100));

  ipcMain.handle(IPC_CHANNELS.httpHistoryClear, async () => {
    db().clearApiHistory();
    appendLog('API request history cleared.');
    return { ok: true };
  });

  ipcMain.handle(IPC_CHANNELS.httpExtractPcap, async () => {
    const pcapPath = captureManager?.getActiveCaptureFilePath() ?? null;
    const customWireshark = db().getState().wiresharkPath;
    return extractHttpAndTlsFromPcap(pcapPath, customWireshark);
  });

  ipcMain.handle(IPC_CHANNELS.httpProxyStart, async (_event, rawPort: unknown) => {
    if (!localProxy) throw new Error('Local proxy server is not initialised.');
    const port = sanitizeProxyPort(rawPort ?? 8888);
    if (port === null) {
      throw new Error('Proxy port must be an integer between 1024 and 65535.');
    }
    return localProxy.start(port);
  });

  ipcMain.handle(IPC_CHANNELS.httpProxyStop, async () => {
    if (!localProxy) throw new Error('Local proxy server is not initialised.');
    return localProxy.stop();
  });

  ipcMain.handle(IPC_CHANNELS.httpProxyStatus, async () => {
    if (!localProxy) throw new Error('Local proxy server is not initialised.');
    return localProxy.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.httpProxyClear, async () => {
    if (!localProxy) throw new Error('Local proxy server is not initialised.');
    return localProxy.clearEntries();
  });

  ipcMain.handle(IPC_CHANNELS.securityAuditRun, async () => {
    if (!securityEngine) throw new Error('Security audit engine is not initialised.');
    const summary = await securityEngine.runAudit({
      database: db(),
      networkDiagnostics,
      connectionMonitor,
      activePcapPath: captureManager?.getActiveCaptureFilePath() ?? null
    });
    appendLog(
      `Security audit completed | score=${summary.score} | open=${summary.totalOpen} | new=${summary.newFindingsCount}`
    );
    return summary;
  });

  ipcMain.handle(IPC_CHANNELS.securityEventsList, async () => {
    if (!securityEngine) throw new Error('Security audit engine is not initialised.');
    return securityEngine.buildSummary(db().listSecurityEvents(200), 0);
  });

  ipcMain.handle(IPC_CHANNELS.securityEventStatusSet, async (_event, rawPayload: unknown) => {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid security status payload.');
    }
    const { id, status } = rawPayload as { id?: unknown; status?: unknown };
    if (
      typeof id !== 'number' ||
      !Number.isInteger(id) ||
      id <= 0 ||
      typeof status !== 'string' ||
      !VALID_SECURITY_STATUSES.includes(status as SecurityEventStatus)
    ) {
      throw new Error('Invalid security event ID or status.');
    }
    return { ok: db().setSecurityEventStatus(id, status as SecurityEventStatus) };
  });

  ipcMain.handle(IPC_CHANNELS.securityEventsClear, async (_event, onlyResolved: unknown) => {
    db().clearSecurityEvents(Boolean(onlyResolved));
    appendLog(`Security events cleared (onlyResolved=${Boolean(onlyResolved)}).`);
    return { ok: true };
  });

  ipcMain.handle(IPC_CHANNELS.securityReportBundle, async () => {
    if (!securityEngine) throw new Error('Security audit engine is not initialised.');
    const osSummary = snapshotState
      ? `${snapshotState.osName} ${snapshotState.osVersion} (${snapshotState.architecture})`
      : undefined;
    return securityEngine.buildTechnicalReportBundle(
      db(),
      app.getVersion() || APP_VERSION,
      osSummary
    );
  });

  ipcMain.handle(
    IPC_CHANNELS.securityReportExport,
    async (_event, rawFormat: unknown): Promise<ActionResult> => {
      if (!securityEngine) throw new Error('Security audit engine is not initialised.');
      const validFormats: TechnicalReportFormat[] = [
        'json',
        'csv',
        'html',
        'pdf',
        'incident-dataset'
      ];
      if (typeof rawFormat !== 'string' || !validFormats.includes(rawFormat as TechnicalReportFormat)) {
        throw new Error('Invalid technical report format.');
      }
      const format = rawFormat as TechnicalReportFormat;
      const win = getWindow();
      if (!win) throw new Error('No application window is available.');

      const ext =
        format === 'pdf'
          ? 'pdf'
          : format === 'html'
            ? 'html'
            : format === 'csv'
              ? 'csv'
              : 'json';
      const prefix = format === 'incident-dataset' ? 'mentorium-incidents' : 'mentorium-technical-report';
      const filterName =
        format === 'pdf'
          ? 'PDF Report (*.pdf)'
          : format === 'html'
            ? 'HTML Technical Report (*.html)'
            : format === 'csv'
              ? 'CSV Security Log (*.csv)'
              : 'JSON Report (*.json)';

      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        title: `Export Mentorium Report (${format.toUpperCase()})`,
        defaultPath: `${prefix}-${Date.now()}.${ext}`,
        filters: [{ name: filterName, extensions: [ext] }]
      });
      if (canceled || !filePath) {
        return { ok: false, message: 'Export cancelled.' };
      }

      const osSummary = snapshotState
        ? `${snapshotState.osName} ${snapshotState.osVersion} (${snapshotState.architecture})`
        : undefined;
      const bundle = securityEngine.buildTechnicalReportBundle(
        db(),
        app.getVersion() || APP_VERSION,
        osSummary
      );

      if (format === 'pdf') {
        const html = renderTechnicalReportHtml(bundle);
        const pdfBuf = await renderHtmlToPdfBuffer(html);
        const { writeFile } = await import('node:fs/promises');
        await writeFile(filePath, pdfBuf);
      } else if (format === 'html') {
        await writeTextFile(filePath, renderTechnicalReportHtml(bundle));
      } else if (format === 'csv') {
        await writeTextFile(filePath, serializeSecurityEventsCsv(bundle.securityEvents));
      } else if (format === 'incident-dataset') {
        await writeTextFile(
          filePath,
          serializeIncidentDatasetJson(bundle.securityEvents, bundle.applicationVersion)
        );
      } else {
        await writeTextFile(filePath, serializeTechnicalReportJson(bundle));
      }

      appendLog(`Technical report exported (${format}): ${filePath}`);
      return { ok: true, message: `Report exported to ${filePath}` };
    }
  );

  ipcMain.handle(IPC_CHANNELS.knowledgeList, async () => db().listKnowledgeEntries());

  ipcMain.handle(IPC_CHANNELS.knowledgeUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid knowledge entry payload.');
    }
    const candidate = rawInput as Partial<UpsertKnowledgeEntryInput>;
    if (
      typeof candidate.titleEn !== 'string' ||
      !candidate.titleEn.trim() ||
      typeof candidate.commandTemplate !== 'string' ||
      !candidate.commandTemplate.trim()
    ) {
      throw new Error('Title and command template are required.');
    }
    const saved = db().upsertKnowledgeEntry({
      id: typeof candidate.id === 'string' ? candidate.id : undefined,
      domain: candidate.domain,
      category: candidate.category ?? 'interfaces-ip',
      shell: candidate.shell ?? 'powershell',
      riskLevel: candidate.riskLevel ?? 'read-only',
      titleEn: candidate.titleEn,
      titleRu: typeof candidate.titleRu === 'string' ? candidate.titleRu : undefined,
      summaryEn: typeof candidate.summaryEn === 'string' ? candidate.summaryEn : '',
      summaryRu: typeof candidate.summaryRu === 'string' ? candidate.summaryRu : undefined,
      whereDataComesFromEn:
        typeof candidate.whereDataComesFromEn === 'string'
          ? candidate.whereDataComesFromEn
          : undefined,
      whereDataComesFromRu:
        typeof candidate.whereDataComesFromRu === 'string'
          ? candidate.whereDataComesFromRu
          : undefined,
      howToReadEn: typeof candidate.howToReadEn === 'string' ? candidate.howToReadEn : undefined,
      howToReadRu: typeof candidate.howToReadRu === 'string' ? candidate.howToReadRu : undefined,
      commandTemplate: candidate.commandTemplate,
      params: Array.isArray(candidate.params) ? candidate.params : undefined,
      tags: Array.isArray(candidate.tags) ? candidate.tags : undefined,
      isFavorite: candidate.isFavorite
    });
    appendLog(`Knowledge entry saved: ${saved.id}`);
    return saved;
  });

  ipcMain.handle(IPC_CHANNELS.knowledgeDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.startsWith('custom-')) {
      throw new Error('Only custom knowledge entries can be deleted.');
    }
    return { ok: db().deleteKnowledgeEntry(rawId) };
  });

  ipcMain.handle(IPC_CHANNELS.knowledgeToggleFavorite, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new Error('Invalid knowledge entry ID.');
    }
    return { isFavorite: db().toggleKnowledgeFavorite(rawId.trim()) };
  });

  ipcMain.handle(IPC_CHANNELS.knowledgeExport, async (): Promise<ActionResult> => {
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Export Mentorium Knowledge Base (JSON)',
      defaultPath: `mentorium-knowledge-base-${Date.now()}.json`,
      filters: [{ name: 'Mentorium Knowledge Base (*.json)', extensions: ['json'] }]
    });
    if (canceled || !filePath) {
      return { ok: false, message: 'Export cancelled.' };
    }
    const entries = db().listKnowledgeEntries();
    await writeTextFile(filePath, serializeKnowledgeExport(entries, app.getVersion() || APP_VERSION));
    appendLog(`Knowledge Base exported: ${filePath} (${entries.length} entries)`);
    return { ok: true, message: `Knowledge Base exported (${entries.length} entries) to ${filePath}` };
  });

  ipcMain.handle(IPC_CHANNELS.knowledgeImport, async (): Promise<KnowledgeImportResult> => {
    const win = getWindow();
    if (!win) throw new Error('No application window is available.');
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Import Mentorium Knowledge Base (JSON)',
      properties: ['openFile'],
      filters: [{ name: 'Mentorium Knowledge Base (*.json)', extensions: ['json'] }]
    });
    if (canceled || filePaths.length === 0) {
      return { ok: false, canceled: true, importedCount: 0, message: 'Import cancelled.' };
    }
    try {
      const info = await stat(filePaths[0]);
      if (info.size > MAX_REPORT_BYTES * 2) {
        return {
          ok: false,
          importedCount: 0,
          message: 'Knowledge Base JSON file exceeds maximum allowed size.'
        };
      }
      const raw = await readFile(filePaths[0], 'utf8');
      const parsed = parseKnowledgeImportText(raw);
      if (!parsed.ok) {
        return { ok: false, importedCount: 0, message: parsed.error };
      }
      for (const item of parsed.entries) {
        db().upsertKnowledgeEntry(item);
      }
      appendLog(`Knowledge Base imported: ${parsed.entries.length} entries from ${filePaths[0]}`);
      return {
        ok: true,
        importedCount: parsed.entries.length,
        message: `Imported ${parsed.entries.length} custom Knowledge Base entries.`
      };
    } catch (err) {
      return {
        ok: false,
        importedCount: 0,
        message: err instanceof Error ? err.message : String(err)
      };
    }
  });

  // --- v1.3.0: Integrated PowerShell Console ---

  ipcMain.handle(IPC_CHANNELS.consoleStatus, async () => {
    if (!consoleEngine) throw new Error('Console engine is not initialised.');
    return consoleEngine.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.consoleRun, async (_event, rawRequest: unknown) => {
    if (!consoleEngine) throw new Error('Console engine is not initialised.');
    if (!rawRequest || typeof rawRequest !== 'object') {
      throw new Error('Invalid console command request.');
    }
    const req = rawRequest as Partial<ConsoleRunRequest>;
    const command = normalizeConsoleCommand(req.command);
    if (!command) {
      throw new Error('Command cannot be empty.');
    }
    const shell = sanitizeConsoleShell(req.shell);
    const timeoutSec = sanitizeConsoleTimeout(req.timeoutSec);
    const result = await consoleEngine.run(
      {
        command,
        shell,
        cwd: typeof req.cwd === 'string' ? req.cwd : undefined,
        timeoutSec,
        sourceTitle: typeof req.sourceTitle === 'string' ? req.sourceTitle : undefined,
        knowledgeId: typeof req.knowledgeId === 'string' ? req.knowledgeId : undefined
      },
      (streamEvent) => {
        const win = getWindow();
        if (win && !win.isDestroyed()) {
          win.webContents.send(IPC_EVENTS.consoleOutput, streamEvent);
        }
      }
    );

    const historyEntry = db().recordConsoleRun({
      id: result.runId,
      command,
      shell,
      cwd: result.cwd,
      elevated: result.elevated,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      status: result.status,
      sourceTitle: typeof req.sourceTitle === 'string' ? req.sourceTitle : '',
      knowledgeId: typeof req.knowledgeId === 'string' ? req.knowledgeId : '',
      outputSnippet: result.outputSnippet
    });

    appendLog(
      `Console command finished | shell=${shell} | status=${result.status} | exit=${result.exitCode ?? 'null'} | ms=${result.durationMs}`
    );

    return {
      runId: result.runId,
      ok: result.ok,
      status: result.status,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      elevated: result.elevated,
      truncated: result.truncated,
      errorMessage: result.errorMessage,
      historyEntry
    };
  });

  ipcMain.handle(IPC_CHANNELS.consoleStop, async () => {
    if (!consoleEngine) throw new Error('Console engine is not initialised.');
    const stopped = await consoleEngine.stop();
    if (stopped.stoppedRunId) {
      appendLog(`Console command stopped by user: ${stopped.stoppedRunId}`);
    }
    return stopped;
  });

  ipcMain.handle(IPC_CHANNELS.consoleRunElevated, async (_event, rawRequest: unknown) => {
    if (!consoleEngine) throw new Error('Console engine is not initialised.');
    if (!rawRequest || typeof rawRequest !== 'object') {
      throw new Error('Invalid console command request.');
    }
    const req = rawRequest as Partial<ConsoleRunRequest>;
    const command = normalizeConsoleCommand(req.command);
    if (!command) {
      throw new Error('Command cannot be empty.');
    }
    const shell = sanitizeConsoleShell(req.shell);
    const result = await consoleEngine.runElevatedExternal({
      command,
      shell,
      cwd: typeof req.cwd === 'string' ? req.cwd : undefined,
      sourceTitle: typeof req.sourceTitle === 'string' ? req.sourceTitle : undefined,
      knowledgeId: typeof req.knowledgeId === 'string' ? req.knowledgeId : undefined
    });

    const historyEntry = db().recordConsoleRun({
      id: result.runId,
      command,
      shell,
      cwd: result.cwd,
      elevated: true,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      status: result.status,
      sourceTitle: typeof req.sourceTitle === 'string' ? req.sourceTitle : '',
      knowledgeId: typeof req.knowledgeId === 'string' ? req.knowledgeId : '',
      outputSnippet: result.outputSnippet || result.errorMessage || ''
    });

    appendLog(
      `Console elevated UAC launch | shell=${shell} | status=${result.status} | ms=${result.durationMs}`
    );

    return {
      runId: result.runId,
      ok: result.ok,
      status: result.status,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      elevated: true,
      truncated: false,
      errorMessage: result.errorMessage,
      historyEntry
    };
  });

  ipcMain.handle(IPC_CHANNELS.consoleHistoryList, async () => db().listConsoleHistory(100));

  ipcMain.handle(IPC_CHANNELS.consoleHistoryClear, async () => {
    db().clearConsoleHistory();
    appendLog('Console command history cleared.');
    return { ok: true };
  });

  // --- v1.4.0: Windows Admin & Network Tools Hub ---

  ipcMain.handle(IPC_CHANNELS.windowsToolsList, async () => {
    if (!windowsToolsEngine) throw new Error('Windows Tools engine is not initialised.');
    return windowsToolsEngine.buildMergedCatalogAsync(
      db().listCustomWindowsTools(),
      db().getFavoriteWindowsToolIds(),
      db().getWindowsToolUsageMap()
    );
  });

  ipcMain.handle(IPC_CHANNELS.windowsToolsLaunch, async (_event, rawPayload: unknown) => {
    if (!windowsToolsEngine) throw new Error('Windows Tools engine is not initialised.');
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Invalid Windows tool launch payload.');
    }
    const { id, asAdmin } = rawPayload as { id?: unknown; asAdmin?: unknown };
    if (typeof id !== 'string' || !id.trim()) {
      throw new Error('Invalid Windows tool ID.');
    }
    const cleanId = id.trim().slice(0, 80);
    const elevate = Boolean(asAdmin);

    const result = cleanId.startsWith('custom-tool-')
      ? (() => {
          const rec = db()
            .listCustomWindowsTools()
            .find((c) => c.id === cleanId);
          if (!rec) {
            return Promise.resolve({
              ok: false,
              id: cleanId,
              elevated: elevate,
              message: `Custom shortcut not found: ${cleanId}`
            });
          }
          return windowsToolsEngine.launchCustom(rec, elevate);
        })()
      : windowsToolsEngine.launchBuiltIn(cleanId, elevate);

    const finalRes = await result;
    if (finalRes.ok) {
      db().recordWindowsToolLaunch(cleanId);
    }
    appendLog(
      `Windows tool launch | id=${cleanId} | elevated=${finalRes.elevated} | ok=${finalRes.ok}`
    );
    return finalRes;
  });

  ipcMain.handle(IPC_CHANNELS.windowsToolsFavoriteToggle, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new Error('Invalid Windows tool ID.');
    }
    return { isFavorite: db().toggleWindowsToolFavorite(rawId.trim()) };
  });

  ipcMain.handle(IPC_CHANNELS.windowsToolsCustomUpsert, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid custom shortcut payload.');
    }
    const candidate = rawInput as Partial<UpsertCustomWindowsToolInput>;
    if (
      typeof candidate.titleEn !== 'string' ||
      !candidate.titleEn.trim() ||
      typeof candidate.targetPath !== 'string' ||
      !candidate.targetPath.trim()
    ) {
      throw new Error('Shortcut name and target path are required.');
    }
    const saved = db().upsertCustomWindowsTool({
      id: typeof candidate.id === 'string' ? candidate.id : undefined,
      category: candidate.category,
      titleEn: candidate.titleEn,
      titleRu: typeof candidate.titleRu === 'string' ? candidate.titleRu : undefined,
      summaryEn: typeof candidate.summaryEn === 'string' ? candidate.summaryEn : '',
      summaryRu: typeof candidate.summaryRu === 'string' ? candidate.summaryRu : undefined,
      targetPath: candidate.targetPath,
      args: typeof candidate.args === 'string' ? candidate.args : '',
      recommendedAdmin: Boolean(candidate.recommendedAdmin),
      tags: Array.isArray(candidate.tags) ? candidate.tags : undefined,
      isFavorite: candidate.isFavorite
    });
    appendLog(`Custom Windows shortcut saved: ${saved.id}`);
    return saved;
  });

  ipcMain.handle(IPC_CHANNELS.windowsToolsCustomDelete, async (_event, rawId: unknown) => {
    if (typeof rawId !== 'string' || !rawId.startsWith('custom-tool-')) {
      throw new Error('Only custom shortcuts can be deleted.');
    }
    return { ok: db().deleteCustomWindowsTool(rawId) };
  });

  ipcMain.handle(
    IPC_CHANNELS.windowsToolsBrowseTarget,
    async (): Promise<WindowsToolBrowseResult> => {
      const win = getWindow();
      if (!win) throw new Error('No application window is available.');
      const { canceled, filePaths } = await dialog.showOpenDialog(win, {
        title: 'Select Application, Tool or Shortcut',
        properties: ['openFile'],
        filters: [
          {
            name: 'Executables & Admin Tools (*.exe, *.msc, *.cpl, *.lnk, *.bat, *.cmd)',
            extensions: ['exe', 'msc', 'cpl', 'lnk', 'bat', 'cmd']
          },
          { name: 'All Files (*.*)', extensions: ['*'] }
        ]
      });
      if (canceled || filePaths.length === 0) {
        return { ok: false, canceled: true };
      }
      const chosen = filePaths[0];
      const base = path.basename(chosen, path.extname(chosen));
      return {
        ok: true,
        filePath: chosen,
        suggestedTitle: base
      };
    }
  );

  // Stage C & E: Windows Architecture Explorer on-demand read-only Live Checks
  ipcMain.handle(IPC_CHANNELS.winExplorerFirewallCheck, async () => runFirewallLiveCheck());
  ipcMain.handle(IPC_CHANNELS.winExplorerLiveCheck, async (_event, kind: unknown) => {
    if (!isValidSubsystemLiveCheckKind(kind)) {
      throw new Error('Invalid subsystem live check kind.');
    }
    return runSubsystemLiveCheck(kind);
  });

  // Stage H2: Learning Track SQLite personal notes & voluntary explored state
  ipcMain.handle(IPC_CHANNELS.learningTrackStateList, async () =>
    db().listLearningTrackStates()
  );
  ipcMain.handle(IPC_CHANNELS.learningTrackStateSave, async (_event, rawInput: unknown) => {
    if (!rawInput || typeof rawInput !== 'object') {
      throw new Error('Invalid learning track state payload.');
    }
    const input = rawInput as { topicId?: string; noteText?: string; explored?: boolean };
    if (typeof input.topicId !== 'string' || !input.topicId.trim()) {
      throw new Error('Valid topicId is required.');
    }
    return db().saveLearningTrackState({
      topicId: input.topicId.trim(),
      noteText: typeof input.noteText === 'string' ? input.noteText : undefined,
      explored: typeof input.explored === 'boolean' ? input.explored : undefined
    });
  });

  // v1.5.0–v1.7.1: AI Mentor Provider, Loupe Capture, Wiki & Chat History (extracted module)
  registerAiMentorIpcHandlers({ db, getWindow, appendLog, writeTextFile });
}

async function writeTextFile(filePath: string, content: string): Promise<void> {
  const { writeFile } = await import('node:fs/promises');
  await writeFile(filePath, content, 'utf8');
}
