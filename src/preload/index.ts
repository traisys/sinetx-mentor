import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  clampMaxPacketBuffer,
  validateInterfaceId,
  validateWiresharkDir
} from '../shared/captureParsers';
import type { CapturePacketBatchEvent, CaptureStatusSnapshot } from '../shared/captureTypes';
import type { ConsoleStreamEvent } from '../shared/consoleTypes';
import {
  normalizeConsoleCommand,
  sanitizeConsoleShell,
  sanitizeConsoleTimeout
} from '../shared/consoleUtils';
import {
  sanitizeHttpHeaders,
  sanitizeHttpMethod,
  sanitizeProxyPort,
  validateHttpUrl
} from '../shared/httpParsers';
import { IPC_CHANNELS, IPC_EVENTS } from '../shared/ipcChannels';
import { isValidSubsystemLiveCheckKind } from '../shared/windowsArchitectureTypes';
import { parsePortSpec, validateHostOrIp } from '../shared/networkParsers';
import type {
  PingStreamEvent,
  SpeedTestProgressEvent,
  TracerouteStreamEvent
} from '../shared/networkTypes';
import { validateDisplayFilter, validateFrameNumber } from '../shared/packetDissector';
import { ipv4ToInt, parseScanTargetRange } from '../shared/scannerParsers';
import type { ScanPortProfile, ScanStreamEvent } from '../shared/scannerTypes';
import type { BavaApi } from '../shared/types';

/**
 * Restricted, argument-validated preload bridge.
 * Built as a self-contained bundle requiring only `electron`.
 */
const api: BavaApi = {
  getSystemInformation: () => ipcRenderer.invoke(IPC_CHANNELS.systemGet),
  runDiagnosticSuite: () => {
    const probe = `ipc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return ipcRenderer.invoke(IPC_CHANNELS.diagnosticsRun, probe);
  },
  getPersistedState: () => ipcRenderer.invoke(IPC_CHANNELS.databaseState),
  setTheme: (theme) => {
    if (theme !== 'light' && theme !== 'dark' && theme !== 'system') {
      return Promise.reject(new Error('Invalid theme value.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.themeSet, theme);
  },
  setLanguage: (language) => {
    if (language !== 'en' && language !== 'ru') {
      return Promise.reject(new Error('Invalid language value.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.languageSet, language);
  },
  setWiresharkPath: (directoryPath) => {
    const validated = validateWiresharkDir(directoryPath);
    if (validated === null) {
      return Promise.reject(new Error('Invalid Wireshark directory path.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.wiresharkPathSet, validated);
  },
  setMaxPacketBuffer: (limit) => {
    const safeLimit = clampMaxPacketBuffer(limit);
    return ipcRenderer.invoke(IPC_CHANNELS.maxPacketBufferSet, safeLimit);
  },
  saveReport: () => ipcRenderer.invoke(IPC_CHANNELS.reportSave),
  loadReport: () => ipcRenderer.invoke(IPC_CHANNELS.reportLoad),
  getSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.appSnapshot),
  getCaptureEnvironment: () => ipcRenderer.invoke(IPC_CHANNELS.captureEnv),
  listNetworkAdapters: () => ipcRenderer.invoke(IPC_CHANNELS.captureAdapters),
  startCapture: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid capture options.'));
    }
    const interfaceId = validateInterfaceId(options.interfaceId);
    if (!interfaceId) {
      return Promise.reject(new Error('Invalid network adapter identifier.'));
    }
    const adapterLabel =
      typeof options.adapterLabel === 'string' ? options.adapterLabel.slice(0, 120) : interfaceId;
    return ipcRenderer.invoke(IPC_CHANNELS.captureStart, { interfaceId, adapterLabel });
  },
  stopCapture: () => ipcRenderer.invoke(IPC_CHANNELS.captureStop),
  getCaptureStatus: () => ipcRenderer.invoke(IPC_CHANNELS.captureStatus),
  inspectPacket: (frameNumber) => {
    const validNo = validateFrameNumber(frameNumber);
    if (!validNo) {
      return Promise.reject(new Error('Invalid frame number.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.captureInspect, validNo);
  },
  applyDisplayFilter: (expression) => {
    const validExpr = validateDisplayFilter(expression);
    if (validExpr === null) {
      return Promise.reject(new Error('Invalid display filter expression.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.captureFilter, validExpr);
  },
  savePcap: () => ipcRenderer.invoke(IPC_CHANNELS.captureSavePcap),
  openPcap: () => ipcRenderer.invoke(IPC_CHANNELS.captureOpenPcap),
  getDashboardTelemetry: (forceRefresh) =>
    ipcRenderer.invoke(IPC_CHANNELS.netDashboard, Boolean(forceRefresh)),
  startPing: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid ping options.'));
    }
    const host = validateHostOrIp(options.host);
    if (!host) {
      return Promise.reject(new Error('Invalid hostname or IP address.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.netPingStart, {
      host,
      continuous: Boolean(options.continuous),
      count: typeof options.count === 'number' ? options.count : 4
    });
  },
  stopPing: () => ipcRenderer.invoke(IPC_CHANNELS.netPingStop),
  startTraceroute: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid traceroute options.'));
    }
    const host = validateHostOrIp(options.host);
    if (!host) {
      return Promise.reject(new Error('Invalid hostname or IP address.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.netTracerouteStart, {
      host,
      maxHops: typeof options.maxHops === 'number' ? options.maxHops : 20,
      resolveHostnames: Boolean(options.resolveHostnames)
    });
  },
  stopTraceroute: () => ipcRenderer.invoke(IPC_CHANNELS.netTracerouteStop),
  runDnsLookup: (query) => {
    const valid = validateHostOrIp(query);
    if (!valid) {
      return Promise.reject(new Error('Invalid hostname or IP address.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.netDnsLookup, valid);
  },
  runPortCheck: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid port check options.'));
    }
    const host = validateHostOrIp(options.host);
    if (!host) {
      return Promise.reject(new Error('Invalid hostname or IP address.'));
    }
    const parsedPorts = parsePortSpec(options.portsSpec);
    if (!parsedPorts.ok) {
      return Promise.reject(new Error(parsedPorts.error));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.netPortCheck, {
      host,
      portsSpec: options.portsSpec,
      timeoutMs: typeof options.timeoutMs === 'number' ? options.timeoutMs : 1500
    });
  },
  getIpConfiguration: () => ipcRenderer.invoke(IPC_CHANNELS.netIpConfig),
  getArpTable: () => ipcRenderer.invoke(IPC_CHANNELS.netArpTable),
  getRoutingTable: () => ipcRenderer.invoke(IPC_CHANNELS.netRoutingTable),
  startSpeedTest: () => ipcRenderer.invoke(IPC_CHANNELS.netSpeedTestStart),
  stopSpeedTest: () => ipcRenderer.invoke(IPC_CHANNELS.netSpeedTestStop),
  getLocalSubnets: () => ipcRenderer.invoke(IPC_CHANNELS.scannerSubnets),
  startNetworkScan: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid scan options.'));
    }
    const parsed = parseScanTargetRange(options.targetRange);
    if (!parsed.ok) {
      return Promise.reject(new Error(parsed.error));
    }
    const portProfile: ScanPortProfile =
      options.portProfile === 'quick' || options.portProfile === 'extended'
        ? options.portProfile
        : 'none';
    return ipcRenderer.invoke(IPC_CHANNELS.scannerStart, {
      targetRange: parsed.normalizedRange,
      portProfile
    });
  },
  stopNetworkScan: () => ipcRenderer.invoke(IPC_CHANNELS.scannerStop),
  listNetworkDevices: () => ipcRenderer.invoke(IPC_CHANNELS.scannerDevicesList),
  upsertNetworkDevice: (input) => {
    if (!input || typeof input !== 'object' || ipv4ToInt(String(input.ip ?? '')) === null) {
      return Promise.reject(new Error('Invalid device IPv4 address.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.scannerDevicesUpsert, input);
  },
  deleteNetworkDevice: (id) => {
    if (!Number.isInteger(id) || id <= 0) {
      return Promise.reject(new Error('Invalid device ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.scannerDevicesDelete, id);
  },
  listScanHistory: () => ipcRenderer.invoke(IPC_CHANNELS.scannerHistoryList),
  getConnectionsSnapshot: (forceRefresh) =>
    ipcRenderer.invoke(IPC_CHANNELS.connectionsSnapshot, Boolean(forceRefresh)),
  listConnectionHistory: () => ipcRenderer.invoke(IPC_CHANNELS.connectionsHistoryList),
  clearConnectionHistory: () => ipcRenderer.invoke(IPC_CHANNELS.connectionsHistoryClear),
  scanWirelessNetworks: () => ipcRenderer.invoke(IPC_CHANNELS.wirelessScan),
  getTopologyGraph: () => ipcRenderer.invoke(IPC_CHANNELS.topologyGet),
  importTopologyFromScanner: () => ipcRenderer.invoke(IPC_CHANNELS.topologyImport),
  applyTopologyLayout: (preset) => {
    if (preset !== 'subnet' && preset !== 'radial' && preset !== 'grid') {
      return Promise.reject(new Error('Invalid layout preset.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyLayout, preset);
  },
  upsertTopologyNode: (input) => {
    if (!input || typeof input !== 'object' || typeof input.label !== 'string' || !input.label.trim()) {
      return Promise.reject(new Error('Node label is required.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyNodeUpsert, input);
  },
  moveTopologyNode: (id, x, y) => {
    if (typeof id !== 'string' || !id.trim() || !Number.isFinite(x) || !Number.isFinite(y)) {
      return Promise.reject(new Error('Invalid node position payload.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyNodeMove, { id: id.trim(), x, y });
  },
  deleteTopologyNode: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid node ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyNodeDelete, id.trim());
  },
  upsertTopologyEdge: (input) => {
    if (
      !input ||
      typeof input !== 'object' ||
      typeof input.sourceId !== 'string' ||
      typeof input.targetId !== 'string' ||
      !input.sourceId.trim() ||
      !input.targetId.trim() ||
      input.sourceId.trim() === input.targetId.trim()
    ) {
      return Promise.reject(new Error('Link requires two distinct node IDs.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyEdgeUpsert, input);
  },
  deleteTopologyEdge: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid link ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyEdgeDelete, id.trim());
  },
  exportTopology: (format) => {
    if (format !== 'svg' && format !== 'json') {
      return Promise.reject(new Error('Invalid export format.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.topologyExport, format);
  },
  sendApiRequest: (options) => {
    if (!options || typeof options !== 'object') {
      return Promise.reject(new Error('Invalid API request options.'));
    }
    const url = validateHttpUrl(options.url);
    if (!url) {
      return Promise.reject(new Error('Invalid HTTP or HTTPS URL.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.httpRequestSend, {
      method: sanitizeHttpMethod(options.method),
      url,
      headers: sanitizeHttpHeaders(options.headers),
      body: typeof options.body === 'string' ? options.body : '',
      timeoutMs: typeof options.timeoutMs === 'number' ? options.timeoutMs : 10000,
      graphqlMode: Boolean(options.graphqlMode),
      graphqlVariables:
        typeof options.graphqlVariables === 'string' ? options.graphqlVariables : ''
    });
  },
  listApiHistory: () => ipcRenderer.invoke(IPC_CHANNELS.httpHistoryList),
  clearApiHistory: () => ipcRenderer.invoke(IPC_CHANNELS.httpHistoryClear),
  extractHttpFromPcap: () => ipcRenderer.invoke(IPC_CHANNELS.httpExtractPcap),
  startLocalProxy: (port = 8888) => {
    const safePort = sanitizeProxyPort(port);
    if (safePort === null) {
      return Promise.reject(new Error('Proxy port must be an integer between 1024 and 65535.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.httpProxyStart, safePort);
  },
  stopLocalProxy: () => ipcRenderer.invoke(IPC_CHANNELS.httpProxyStop),
  getLocalProxyStatus: () => ipcRenderer.invoke(IPC_CHANNELS.httpProxyStatus),
  clearLocalProxyEntries: () => ipcRenderer.invoke(IPC_CHANNELS.httpProxyClear),
  runSecurityAudit: () => ipcRenderer.invoke(IPC_CHANNELS.securityAuditRun),
  getSecuritySummary: () => ipcRenderer.invoke(IPC_CHANNELS.securityEventsList),
  setSecurityEventStatus: (id, status) => {
    if (!Number.isInteger(id) || id <= 0) {
      return Promise.reject(new Error('Invalid security event ID.'));
    }
    if (status !== 'open' && status !== 'acknowledged' && status !== 'resolved') {
      return Promise.reject(new Error('Invalid security event status.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.securityEventStatusSet, { id, status });
  },
  clearSecurityEvents: (onlyResolved = false) =>
    ipcRenderer.invoke(IPC_CHANNELS.securityEventsClear, Boolean(onlyResolved)),
  getTechnicalReportBundle: () => ipcRenderer.invoke(IPC_CHANNELS.securityReportBundle),
  exportTechnicalReport: (format) => {
    if (
      format !== 'json' &&
      format !== 'csv' &&
      format !== 'html' &&
      format !== 'pdf' &&
      format !== 'incident-dataset'
    ) {
      return Promise.reject(new Error('Invalid technical report format.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.securityReportExport, format);
  },
  listKnowledgeEntries: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeList),
  upsertKnowledgeEntry: (input) => {
    if (
      !input ||
      typeof input !== 'object' ||
      typeof input.titleEn !== 'string' ||
      !input.titleEn.trim() ||
      typeof input.commandTemplate !== 'string' ||
      !input.commandTemplate.trim()
    ) {
      return Promise.reject(new Error('Title and command template are required.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.knowledgeUpsert, input);
  },
  deleteKnowledgeEntry: (id) => {
    if (typeof id !== 'string' || !id.startsWith('custom-')) {
      return Promise.reject(new Error('Only custom knowledge entries can be deleted.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.knowledgeDelete, id);
  },
  toggleKnowledgeFavorite: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid knowledge entry ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.knowledgeToggleFavorite, id.trim());
  },
  exportKnowledgeBase: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeExport),
  importKnowledgeBase: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeImport),
  getConsoleStatus: () => ipcRenderer.invoke(IPC_CHANNELS.consoleStatus),
  runConsoleCommand: (request) => {
    if (!request || typeof request !== 'object') {
      return Promise.reject(new Error('Invalid console request.'));
    }
    const command = normalizeConsoleCommand(request.command);
    if (!command) {
      return Promise.reject(new Error('Command cannot be empty.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.consoleRun, {
      command,
      shell: sanitizeConsoleShell(request.shell),
      cwd: typeof request.cwd === 'string' ? request.cwd.trim().slice(0, 400) : undefined,
      timeoutSec: sanitizeConsoleTimeout(request.timeoutSec),
      sourceTitle:
        typeof request.sourceTitle === 'string' ? request.sourceTitle.trim().slice(0, 160) : undefined,
      knowledgeId:
        typeof request.knowledgeId === 'string' ? request.knowledgeId.trim().slice(0, 80) : undefined
    });
  },
  stopConsoleCommand: () => ipcRenderer.invoke(IPC_CHANNELS.consoleStop),
  runConsoleElevated: (request) => {
    if (!request || typeof request !== 'object') {
      return Promise.reject(new Error('Invalid console request.'));
    }
    const command = normalizeConsoleCommand(request.command);
    if (!command) {
      return Promise.reject(new Error('Command cannot be empty.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.consoleRunElevated, {
      command,
      shell: sanitizeConsoleShell(request.shell),
      cwd: typeof request.cwd === 'string' ? request.cwd.trim().slice(0, 400) : undefined,
      sourceTitle:
        typeof request.sourceTitle === 'string' ? request.sourceTitle.trim().slice(0, 160) : undefined,
      knowledgeId:
        typeof request.knowledgeId === 'string' ? request.knowledgeId.trim().slice(0, 80) : undefined
    });
  },
  listConsoleHistory: () => ipcRenderer.invoke(IPC_CHANNELS.consoleHistoryList),
  clearConsoleHistory: () => ipcRenderer.invoke(IPC_CHANNELS.consoleHistoryClear),
  listWindowsTools: () => ipcRenderer.invoke(IPC_CHANNELS.windowsToolsList),
  launchWindowsTool: (id, asAdmin = false) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid Windows tool ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.windowsToolsLaunch, {
      id: id.trim().slice(0, 80),
      asAdmin: Boolean(asAdmin)
    });
  },
  toggleWindowsToolFavorite: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid Windows tool ID.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.windowsToolsFavoriteToggle, id.trim().slice(0, 80));
  },
  upsertCustomWindowsTool: (input) => {
    if (
      !input ||
      typeof input !== 'object' ||
      typeof input.titleEn !== 'string' ||
      !input.titleEn.trim() ||
      typeof input.targetPath !== 'string' ||
      !input.targetPath.trim()
    ) {
      return Promise.reject(new Error('Shortcut name and target path are required.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.windowsToolsCustomUpsert, input);
  },
  deleteCustomWindowsTool: (id) => {
    if (typeof id !== 'string' || !id.startsWith('custom-tool-')) {
      return Promise.reject(new Error('Only custom shortcuts can be deleted.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.windowsToolsCustomDelete, id);
  },
  browseWindowsToolTarget: () => ipcRenderer.invoke(IPC_CHANNELS.windowsToolsBrowseTarget),
  getAiMentorSettings: () => ipcRenderer.invoke(IPC_CHANNELS.aiSettingsGet),
  saveAiMentorSettings: (input) => {
    if (!input || typeof input !== 'object') {
      return Promise.reject(new Error('Invalid AI Mentor settings payload.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiSettingsSave, {
      provider: typeof input.provider === 'string' ? input.provider : undefined,
      model: typeof input.model === 'string' ? input.model.slice(0, 100) : undefined,
      apiKey: typeof input.apiKey === 'string' ? input.apiKey.slice(0, 512) : undefined,
      clearApiKey: Boolean(input.clearApiKey),
      customInstructions:
        typeof input.customInstructions === 'string'
          ? input.customInstructions.slice(0, 2000)
          : undefined
    });
  },
  listAiModels: () => ipcRenderer.invoke(IPC_CHANNELS.aiModelsList),
  testAiConnection: () => ipcRenderer.invoke(IPC_CHANNELS.aiTestConnection),
  sendAiChat: (request) => {
    if (!request || typeof request !== 'object' || !Array.isArray(request.messages)) {
      return Promise.reject(new Error('Invalid AI chat request.'));
    }
    const messages = request.messages.slice(-16).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: typeof m.text === 'string' ? m.text.slice(0, 12000) : '',
      imageBase64:
        typeof m.imageBase64 === 'string' && m.imageBase64.length <= 8_000_000
          ? m.imageBase64
          : undefined,
      imageMimeType:
        typeof m.imageMimeType === 'string' ? m.imageMimeType.slice(0, 40) : undefined
    }));
    return ipcRenderer.invoke(IPC_CHANNELS.aiChatSend, {
      messages,
      activePage: typeof request.activePage === 'string' ? request.activePage.slice(0, 60) : undefined,
      language: request.language === 'ru' ? 'ru' : 'en'
    });
  },
  captureLoupeRegion: (rect) => {
    if (!rect || typeof rect !== 'object') {
      return Promise.reject(new Error('Invalid capture rectangle.'));
    }
    const x = Number.isFinite(rect.x) ? Math.max(0, Math.round(rect.x)) : 0;
    const y = Number.isFinite(rect.y) ? Math.max(0, Math.round(rect.y)) : 0;
    const width = Number.isFinite(rect.width) ? Math.max(24, Math.min(4000, Math.round(rect.width))) : 240;
    const height = Number.isFinite(rect.height) ? Math.max(24, Math.min(4000, Math.round(rect.height))) : 160;
    return ipcRenderer.invoke(IPC_CHANNELS.aiLoupeCapture, { x, y, width, height });
  },
  listMentorWiki: () => ipcRenderer.invoke(IPC_CHANNELS.aiWikiList),
  upsertMentorWiki: (input) => {
    if (!input || typeof input !== 'object' || typeof input.title !== 'string' || !input.title.trim()) {
      return Promise.reject(new Error('Wiki entry title is required.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiWikiUpsert, input);
  },
  deleteMentorWiki: (id) => {
    if (typeof id !== 'string' || !id.startsWith('user-wiki-')) {
      return Promise.reject(new Error('Only user-created Wiki entries can be deleted.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiWikiDelete, id);
  },
  toggleMentorWikiFavorite: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid Wiki entry id.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiWikiFavoriteToggle, id.trim());
  },
  listMentorHistory: () => ipcRenderer.invoke(IPC_CHANNELS.aiHistoryList),
  getMentorHistorySession: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid session id.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiHistoryGet, id.trim());
  },
  saveMentorHistorySession: (input) => {
    if (!input || typeof input !== 'object' || typeof input.id !== 'string' || !input.id.trim()) {
      return Promise.reject(new Error('Invalid chat session payload.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiHistorySave, input);
  },
  deleteMentorHistorySession: (id) => {
    if (typeof id !== 'string' || !id.trim()) {
      return Promise.reject(new Error('Invalid session id.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.aiHistoryDelete, id.trim());
  },
  exportMentorDataset: (format) => {
    const safeFormat = format === 'json' ? 'json' : 'jsonl';
    return ipcRenderer.invoke(IPC_CHANNELS.aiDatasetExport, safeFormat);
  },
  onCapturePackets: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: CapturePacketBatchEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.capturePackets, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.capturePackets, handler);
    };
  },
  onCaptureState: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: CaptureStatusSnapshot) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.captureState, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.captureState, handler);
    };
  },
  onPingEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: PingStreamEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.netPingEvent, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.netPingEvent, handler);
    };
  },
  onTracerouteEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: TracerouteStreamEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.netTracerouteEvent, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.netTracerouteEvent, handler);
    };
  },
  onSpeedTestEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: SpeedTestProgressEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.netSpeedTestEvent, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.netSpeedTestEvent, handler);
    };
  },
  onScanEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: ScanStreamEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.scannerEvent, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.scannerEvent, handler);
    };
  },
  onConsoleOutput: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: ConsoleStreamEvent) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_EVENTS.consoleOutput, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.consoleOutput, handler);
    };
  },
  runFirewallLiveCheck: () => ipcRenderer.invoke(IPC_CHANNELS.winExplorerFirewallCheck),
  runSubsystemLiveCheck: (kind) => {
    if (!isValidSubsystemLiveCheckKind(kind)) {
      return Promise.reject(new Error('Invalid subsystem live check kind.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.winExplorerLiveCheck, kind);
  },
  listLearningTrackStates: () => ipcRenderer.invoke(IPC_CHANNELS.learningTrackStateList),
  saveLearningTrackState: (input) => {
    if (!input || typeof input !== 'object' || typeof input.topicId !== 'string' || !input.topicId.trim()) {
      return Promise.reject(new Error('Valid topicId is required.'));
    }
    return ipcRenderer.invoke(IPC_CHANNELS.learningTrackStateSave, {
      topicId: input.topicId.trim().slice(0, 80),
      noteText: typeof input.noteText === 'string' ? input.noteText.slice(0, 8000) : undefined,
      explored: typeof input.explored === 'boolean' ? input.explored : undefined
    });
  }
};

contextBridge.exposeInMainWorld('bava', api);
