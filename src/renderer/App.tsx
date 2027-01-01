import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  CssBaseline,
  IconButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import LanOutlinedIcon from '@mui/icons-material/LanOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import RadarOutlinedIcon from '@mui/icons-material/RadarOutlined';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import WifiOutlinedIcon from '@mui/icons-material/WifiOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import HttpOutlinedIcon from '@mui/icons-material/HttpOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import NetworkCheckOutlinedIcon from '@mui/icons-material/NetworkCheckOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import { I18nProvider, useI18n } from './i18n';
import { buildTheme } from './theme';
import { AppShell, type NavGroup, type NavItem, useThemeMode } from './shell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView, type ThroughputPoint } from '../modules/dashboard';
import { createPendingDiagnostics, type DiagnosticBanner } from '../modules/diagnostics';
import { AiMentorWidget, LoupeOverlay } from '../modules/ai-mentor';
import type { KnowledgeHubTab } from '../modules/knowledge-hub';
import { LiveLabTabBar } from '../modules/live-lab';
import { StudioHomeView } from '../modules/studio-home';
import type { PacketAnalyzerBanner } from '../modules/packet-analyzer';
import type { DocTargetPageId } from '../modules/documentation/types';
import type {
  AiMentorContext,
  AiMentorSettingsView,
  MentorChatSessionRecord,
  PendingLoupeAttachment
} from '../shared/aiTypes';
import type { LiveLabJumpTarget } from '../shared/windowsArchitectureTypes';

const WindowsExplorerView = lazy(() =>
  import('../modules/windows-explorer').then((m) => ({ default: m.WindowsExplorerView }))
);

const NetworkExplorerView = lazy(() =>
  import('../modules/network-explorer').then((m) => ({ default: m.NetworkExplorerView }))
);

const LearningTrackView = lazy(() =>
  import('../modules/learning-track').then((m) => ({ default: m.LearningTrackView }))
);

const KnowledgeHubView = lazy(() =>
  import('../modules/knowledge-hub').then((m) => ({ default: m.KnowledgeHubView }))
);

const DocumentationView = lazy(() =>
  import('../modules/documentation').then((m) => ({ default: m.DocumentationView }))
);
const PowerShellConsoleView = lazy(() =>
  import('../modules/powershell-console').then((m) => ({ default: m.PowerShellConsoleView }))
);
const WindowsToolsView = lazy(() =>
  import('../modules/windows-tools').then((m) => ({ default: m.WindowsToolsView }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const ConnectionMonitorView = lazy(() =>
  import('../modules/connection-monitor').then((m) => ({ default: m.ConnectionMonitorView }))
);
const HttpAnalyzerView = lazy(() =>
  import('../modules/http-analyzer').then((m) => ({ default: m.HttpAnalyzerView }))
);
const NetworkDiagnosticsView = lazy(() =>
  import('../modules/network-diagnostics').then((m) => ({ default: m.NetworkDiagnosticsView }))
);
const NetworkScannerView = lazy(() =>
  import('../modules/network-scanner').then((m) => ({ default: m.NetworkScannerView }))
);
const NetworkTopologyView = lazy(() =>
  import('../modules/network-topology').then((m) => ({ default: m.NetworkTopologyView }))
);
const PacketAnalyzerView = lazy(() =>
  import('../modules/packet-analyzer').then((m) => ({ default: m.PacketAnalyzerView }))
);
const SecurityReportsView = lazy(() =>
  import('../modules/security-reports').then((m) => ({ default: m.SecurityReportsView }))
);
const WirelessAnalyzerView = lazy(() =>
  import('../modules/wireless-analyzer').then((m) => ({ default: m.WirelessAnalyzerView }))
);
import { APP_CONFIG } from '../shared/appConfig';
import { THEME_COLORS } from '../shared/themeColors';
import { appendToRingBuffer } from '../shared/captureParsers';
import type {
  CaptureEnvironmentStatus,
  CaptureStatusSnapshot,
  CapturedPacketSummary,
  NetworkAdapterInfo,
  PacketDissectionResult
} from '../shared/captureTypes';
import type { ProcessNetworkSummary } from '../shared/connectionTypes';
import type { ConsolePrefillPayload } from '../shared/consoleTypes';
import type {
  DashboardTelemetrySnapshot,
  SpeedTestProgressEvent
} from '../shared/networkTypes';
import type { SecurityAuditSummary } from '../shared/securityTypes';
import { APP_NAME, APP_VERSION } from '../shared/types';
import type {
  AppLanguage,
  DiagnosticResult,
  PersistedState,
  RuntimeInformation,
  SystemInformation,
  TestReport,
  ThemeName
} from '../shared/types';

type PageId =
  | 'studio-home'
  | 'learning-track'
  | 'windows-explorer'
  | 'network-explorer'
  | 'network-live'
  | 'traffic-lab'
  | 'lan-security'
  | 'windows-tools'
  | 'knowledge-hub'
  | 'powershell-console'
  | 'documentation'
  | 'settings';

type NetworkLiveTab = 'overview' | 'connections' | 'wireless' | 'diagnostics';
type TrafficLabTab = 'packets' | 'http';
type LanSecurityTab = 'scanner' | 'topology' | 'security';

const MODULE_DOC_ARTICLE_MAP: Record<DocTargetPageId, string> = {
  dashboard: 'dash-metrics',
  'packet-analyzer': 'pkt-layers',
  'network-scanner': 'scan-discovery',
  connections: 'conn-states',
  wireless: 'wifi-signal',
  topology: 'topo-mapping',
  'http-analyzer': 'http-timing-tls',
  'security-reports': 'sec-anomalies',
  'network-diagnostics': 'diag-ping-trace',
  settings: 'settings-guide'
};

const INITIAL_CAPTURE_STATUS: CaptureStatusSnapshot = {
  sessionId: null,
  state: 'idle',
  interfaceId: null,
  adapterLabel: null,
  startedAt: null,
  totalCaptured: 0,
  packetsPerSecond: 0,
  lastError: null,
  hasCaptureFile: false,
  openedFileName: null
};

function readInitialSidebarCollapsed(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const current = window.localStorage.getItem(APP_CONFIG.sidebarStorageKey);
    if (current !== null) return current === '1';
    return window.localStorage.getItem('sinetx.sidebarCollapsed') === '1';
  } catch {
    return false;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function AppContent() {
  const { language, setLanguage, t } = useI18n();
  const { themePreference, setThemePreference, resolvedTheme, setSystemResolved } = useThemeMode();

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        id: 'explore',
        label: t('nav.group.explore'),
        items: [
          {
            id: 'studio-home',
            label: t('nav.studioHome'),
            icon: <ExploreOutlinedIcon />
          },
          {
            id: 'learning-track',
            label: t('nav.learningTrack'),
            icon: <SchoolOutlinedIcon />
          },
          {
            id: 'windows-explorer',
            label: t('nav.windowsExplorer'),
            icon: <AccountTreeOutlinedIcon />
          },
          {
            id: 'network-explorer',
            label: t('nav.networkExplorer'),
            icon: <HubOutlinedIcon />
          }
        ]
      },
      {
        id: 'live-lab',
        label: t('nav.group.liveLab'),
        items: [
          {
            id: 'network-live',
            label: t('nav.networkLive'),
            icon: <LanOutlinedIcon />
          },
          {
            id: 'traffic-lab',
            label: t('nav.trafficLab'),
            icon: <RadarOutlinedIcon />
          },
          {
            id: 'lan-security',
            label: t('nav.lanSecurity'),
            icon: <SecurityOutlinedIcon />
          },
          {
            id: 'windows-tools',
            label: t('nav.windowsTools'),
            icon: <AdminPanelSettingsOutlinedIcon />
          }
        ]
      }
    ],
    [t]
  );

  const footerNavItems: NavItem[] = useMemo(
    () => [
      { id: 'knowledge-hub', label: t('nav.knowledgeHub'), icon: <AutoStoriesOutlinedIcon /> },
      { id: 'powershell-console', label: t('nav.powershellConsole'), icon: <TerminalOutlinedIcon /> },
      { id: 'settings', label: t('nav.settings'), icon: <SettingsOutlinedIcon /> }
    ],
    [t]
  );

  const [activePage, setActivePage] = useState<PageId>('studio-home');
  const [networkLiveTab, setNetworkLiveTab] = useState<NetworkLiveTab>('overview');
  const [trafficLabTab, setTrafficLabTab] = useState<TrafficLabTab>('packets');
  const [lanSecurityTab, setLanSecurityTab] = useState<LanSecurityTab>('scanner');
  const [knowledgeHubTab, setKnowledgeHubTab] = useState<KnowledgeHubTab>('wiki');
  const [selectedDocArticleId, setSelectedDocArticleId] = useState<string>('gs-overview');
  const [consolePrefill, setConsolePrefill] = useState<ConsolePrefillPayload | null>(null);
  const [aiSettings, setAiSettings] = useState<AiMentorSettingsView | null>(null);
  const [loupeActive, setLoupeActive] = useState(false);
  const [pendingLoupe, setPendingLoupe] = useState<PendingLoupeAttachment | null>(null);
  const [restoreMentorSession, setRestoreMentorSession] = useState<MentorChatSessionRecord | null>(null);
  const [pendingMentorPrompt, setPendingMentorPrompt] = useState<{ id: string; text: string } | null>(null);
  const [windowsExplorerContext, setWindowsExplorerContext] = useState<AiMentorContext | undefined>(
    undefined
  );
  const [networkExplorerContext, setNetworkExplorerContext] = useState<AiMentorContext | undefined>(
    undefined
  );
  const [learningTrackContext, setLearningTrackContext] = useState<AiMentorContext | undefined>(
    undefined
  );
  const [windowsFocusNodeId, setWindowsFocusNodeId] = useState<string | null>(null);
  const [networkFocusNodeId, setNetworkFocusNodeId] = useState<string | null>(null);

  // Global keyboard shortcut Ctrl+Shift+L for Visual Loupe
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l' || e.code === 'KeyL')) {
        e.preventDefault();
        setLoupeActive((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [system, setSystem] = useState<SystemInformation | null>(null);
  const [runtime, setRuntime] = useState<RuntimeInformation | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>(createPendingDiagnostics());
  const [persisted, setPersisted] = useState<PersistedState | null>(null);
  const [runningDiagnostics, setRunningDiagnostics] = useState(false);
  const [busyDiagnostics, setBusyDiagnostics] = useState(false);
  const [banner, setBanner] = useState<DiagnosticBanner>(null);
  const [loadedReport, setLoadedReport] = useState<TestReport | null>(null);

  // Dashboard live telemetry state
  const [telemetry, setTelemetry] = useState<DashboardTelemetrySnapshot | null>(null);
  const [topApps, setTopApps] = useState<ProcessNetworkSummary[]>([]);
  const [securitySummary, setSecuritySummary] = useState<SecurityAuditSummary | null>(null);
  const [throughputHistory, setThroughputHistory] = useState<ThroughputPoint[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [dashboardPolling, setDashboardPolling] = useState(true);
  const telemetryInFlightRef = useRef(false);
  const [speedTest, setSpeedTest] = useState<SpeedTestProgressEvent | null>(null);

  // Capture engine & Stage 2 inspector state
  const [captureEnv, setCaptureEnv] = useState<CaptureEnvironmentStatus | null>(null);
  const [captureEnvLoading, setCaptureEnvLoading] = useState(false);
  const [adapters, setAdapters] = useState<NetworkAdapterInfo[]>([]);
  const [adaptersLoading, setAdaptersLoading] = useState(false);
  const [selectedAdapterId, setSelectedAdapterId] = useState<string>('');
  const [captureStatus, setCaptureStatus] = useState<CaptureStatusSnapshot>(INITIAL_CAPTURE_STATUS);
  const [packets, setPackets] = useState<CapturedPacketSummary[]>([]);
  const [bufferTrimmed, setBufferTrimmed] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [packetBanner, setPacketBanner] = useState<PacketAnalyzerBanner | null>(null);
  const [pcapBusy, setPcapBusy] = useState(false);

  // Selected packet dissection (Packet Details + Packet Bytes)
  const [selectedPacketNo, setSelectedPacketNo] = useState<number | null>(null);
  const [dissection, setDissection] = useState<PacketDissectionResult | null>(null);
  const [dissectionLoading, setDissectionLoading] = useState(false);
  const inspectRequestIdRef = useRef(0);

  // Wireshark Display Filter (-Y) state
  const [displayFilterActive, setDisplayFilterActive] = useState('');
  const [displayFilterMatchedSet, setDisplayFilterMatchedSet] = useState<Set<number> | null>(null);
  const [displayFilterError, setDisplayFilterError] = useState<string | null>(null);
  const [displayFilterLoading, setDisplayFilterLoading] = useState(false);

  const maxBufferRef = useRef<number>(APP_CONFIG.capture.defaultMaxBuffer);
  const initialized = useRef(false);

  const api = typeof window !== 'undefined' ? window.bava : undefined;

  useEffect(() => {
    if (persisted?.maxPacketBuffer) {
      maxBufferRef.current = persisted.maxPacketBuffer;
    }
  }, [persisted?.maxPacketBuffer]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(APP_CONFIG.sidebarStorageKey, next ? '1' : '0');
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      return next;
    });
  }, []);

  const pollTelemetry = useCallback(
    async (forceRefresh = false) => {
      if (!api || telemetryInFlightRef.current) return;
      telemetryInFlightRef.current = true;
      if (forceRefresh) setTelemetryLoading(true);
      try {
        const [snap, connSnap, secSnap] = await Promise.all([
          api.getDashboardTelemetry(forceRefresh),
          api.getConnectionsSnapshot(forceRefresh).catch(() => null),
          api.getSecuritySummary().catch(() => null)
        ]);
        setTelemetry(snap);
        if (connSnap) {
          setTopApps(connSnap.byApplication);
        }
        if (secSnap) {
          setSecuritySummary(secSnap);
        }
        setThroughputHistory((prev) =>
          prev
            .concat({
              timestamp: snap.collectedAt,
              downloadBps: snap.downloadBps,
              uploadBps: snap.uploadBps
            })
            .slice(-30)
        );
      } catch {
        // Ignore transient telemetry errors during live polling.
      } finally {
        telemetryInFlightRef.current = false;
        if (forceRefresh) setTelemetryLoading(false);
      }
    },
    [api]
  );

  // Live Dashboard polling (only while Dashboard tab is active and polling is enabled).
  useEffect(() => {
    if (!api) return undefined;
    return api.onSpeedTestEvent((event) => {
      setSpeedTest(event);
    });
  }, [api]);

  const handleStartSpeedTest = useCallback(async () => {
    if (!api) return;
    try {
      await api.startSpeedTest();
    } catch (err) {
      setSpeedTest({
        sessionId: 'local-error',
        phase: 'error',
        pingMs: null,
        downloadMbps: null,
        uploadMbps: null,
        progressPercent: 0,
        error: err instanceof Error ? err.message : 'Speed test failed.'
      });
    }
  }, [api]);

  const handleStopSpeedTest = useCallback(async () => {
    if (!api) return;
    try {
      await api.stopSpeedTest();
    } finally {
      setSpeedTest((prev) =>
        prev && (prev.phase === 'ping' || prev.phase === 'download' || prev.phase === 'upload')
          ? { ...prev, phase: 'idle', progressPercent: 0 }
          : prev
      );
    }
  }, [api]);

  useEffect(() => {
    if (!api || activePage !== 'network-live' || networkLiveTab !== 'overview') return undefined;
    void pollTelemetry(false);
    if (!dashboardPolling) return undefined;
    const timer = setInterval(() => {
      void pollTelemetry(false);
    }, 2500);
    return () => clearInterval(timer);
  }, [api, activePage, networkLiveTab, dashboardPolling, pollTelemetry]);

  const resetInspectionAndFilter = useCallback(() => {
    inspectRequestIdRef.current += 1;
    setSelectedPacketNo(null);
    setDissection(null);
    setDissectionLoading(false);
    setDisplayFilterActive('');
    setDisplayFilterMatchedSet(null);
    setDisplayFilterError(null);
  }, []);

  const refreshCaptureToolsAndAdapters = useCallback(async () => {
    if (!api) return;
    setCaptureEnvLoading(true);
    setAdaptersLoading(true);
    try {
      const env = await api.getCaptureEnvironment();
      setCaptureEnv(env);
      if (env.ready) {
        const list = await api.listNetworkAdapters();
        setAdapters(list);
        setSelectedAdapterId((current) => {
          if (current && list.some((a) => a.id === current)) return current;
          const preferred = list.find((a) => a.status === 'Up') ?? list[0];
          return preferred?.id ?? '';
        });
      } else {
        setAdapters([]);
      }
    } catch (error) {
      setCaptureError(describe(error));
    } finally {
      setCaptureEnvLoading(false);
      setAdaptersLoading(false);
    }
  }, [api]);

  const loadInitialState = useCallback(async () => {
    if (!api) return;
    try {
      const snapshot = await api.getSnapshot();
      setSystem(snapshot.system);
      setRuntime(snapshot.runtime);
      setDiagnostics(snapshot.diagnostics);
      setPersisted(snapshot.persisted);
      setThemePreference(snapshot.persisted.theme);
      setLanguage(snapshot.persisted.language);
      maxBufferRef.current = snapshot.persisted.maxPacketBuffer;
      if (snapshot.persisted.theme === 'system') {
        setSystemResolved(snapshot.resolvedTheme);
      }
      if (!snapshot.system.collectedAt) {
        void api.getSystemInformation().then(setSystem).catch(() => undefined);
      }
      const status = await api.getCaptureStatus();
      setCaptureStatus(status);
      void api.getAiMentorSettings().then(setAiSettings).catch(() => undefined);
      await refreshCaptureToolsAndAdapters();
    } catch (error) {
      setBanner({
        severity: 'error',
        text: t('error.loadState', { reason: describe(error) })
      });
    }
  }, [api, refreshCaptureToolsAndAdapters, setLanguage, setSystemResolved, setThemePreference, t]);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void loadInitialState();
  }, [loadInitialState]);

  useEffect(() => {
    if (!api) return undefined;
    const unsubscribePackets = api.onCapturePackets((batch) => {
      setPackets((prev) => {
        const next = appendToRingBuffer(prev, batch.packets, maxBufferRef.current);
        if (next.trimmed) setBufferTrimmed(true);
        return next.items;
      });
      setCaptureStatus((prev) => ({
        ...prev,
        totalCaptured: batch.totalCaptured,
        packetsPerSecond: batch.packetsPerSecond
      }));
    });
    const unsubscribeState = api.onCaptureState((nextStatus) => {
      setCaptureStatus(nextStatus);
      if (nextStatus.state === 'error' && nextStatus.lastError) {
        setCaptureError(nextStatus.lastError);
      }
    });
    return () => {
      unsubscribePackets();
      unsubscribeState();
    };
  }, [api]);

  const handleStartCapture = useCallback(async () => {
    if (!api || !selectedAdapterId) return;
    setCaptureError(null);
    setPacketBanner(null);
    setPackets([]);
    setBufferTrimmed(false);
    resetInspectionAndFilter();
    const adapter = adapters.find((a) => a.id === selectedAdapterId);
    try {
      const status = await api.startCapture({
        interfaceId: selectedAdapterId,
        adapterLabel: adapter?.friendlyName ?? selectedAdapterId
      });
      setCaptureStatus(status);
    } catch (error) {
      setCaptureError(describe(error));
    }
  }, [adapters, api, resetInspectionAndFilter, selectedAdapterId]);

  const handleStopCapture = useCallback(async () => {
    if (!api) return;
    try {
      const status = await api.stopCapture();
      setCaptureStatus(status);
    } catch (error) {
      setCaptureError(describe(error));
    }
  }, [api]);

  const handleRestartCapture = useCallback(async () => {
    if (!api || !selectedAdapterId) return;
    setCaptureError(null);
    setPacketBanner(null);
    try {
      await api.stopCapture();
      setPackets([]);
      setBufferTrimmed(false);
      resetInspectionAndFilter();
      const adapter = adapters.find((a) => a.id === selectedAdapterId);
      const status = await api.startCapture({
        interfaceId: selectedAdapterId,
        adapterLabel: adapter?.friendlyName ?? selectedAdapterId
      });
      setCaptureStatus(status);
    } catch (error) {
      setCaptureError(describe(error));
    }
  }, [adapters, api, resetInspectionAndFilter, selectedAdapterId]);

  const handleClearPackets = useCallback(() => {
    setPackets([]);
    setBufferTrimmed(false);
    resetInspectionAndFilter();
  }, [resetInspectionAndFilter]);

  const handleSelectPacket = useCallback(
    async (packet: CapturedPacketSummary) => {
      setSelectedPacketNo(packet.no);
      if (!api) return;
      const reqId = inspectRequestIdRef.current + 1;
      inspectRequestIdRef.current = reqId;
      setDissectionLoading(true);
      try {
        const result = await api.inspectPacket(packet.no);
        if (inspectRequestIdRef.current === reqId) {
          setDissection(result);
        }
      } catch (error) {
        if (inspectRequestIdRef.current === reqId) {
          setDissection({
            ok: false,
            frameNumber: packet.no,
            layers: [],
            rawBytes: [],
            byteLength: 0,
            error: describe(error)
          });
        }
      } finally {
        if (inspectRequestIdRef.current === reqId) {
          setDissectionLoading(false);
        }
      }
    },
    [api]
  );

  const handleApplyDisplayFilter = useCallback(
    async (expression: string) => {
      const trimmed = expression.trim();
      if (!trimmed) {
        setDisplayFilterActive('');
        setDisplayFilterMatchedSet(null);
        setDisplayFilterError(null);
        return;
      }
      if (!api) return;
      setDisplayFilterLoading(true);
      setDisplayFilterError(null);
      try {
        const result = await api.applyDisplayFilter(trimmed);
        if (result.ok) {
          setDisplayFilterActive(result.expression);
          setDisplayFilterMatchedSet(new Set(result.matchedFrames));
        } else {
          setDisplayFilterError(result.error ?? 'Display filter failed.');
        }
      } catch (error) {
        setDisplayFilterError(describe(error));
      } finally {
        setDisplayFilterLoading(false);
      }
    },
    [api]
  );

  const handleClearDisplayFilter = useCallback(() => {
    setDisplayFilterActive('');
    setDisplayFilterMatchedSet(null);
    setDisplayFilterError(null);
  }, []);

  const handleOpenPcap = useCallback(async () => {
    if (!api) return;
    setPcapBusy(true);
    setCaptureError(null);
    try {
      const result = await api.openPcap();
      if (result.canceled) return;
      if (result.ok && result.packets) {
        resetInspectionAndFilter();
        setPackets(result.packets);
        setBufferTrimmed(Boolean(result.truncated));
        setPacketBanner({ severity: 'success', text: result.message });
      } else {
        setPacketBanner({ severity: 'error', text: result.message });
      }
    } catch (error) {
      setPacketBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: describe(error) })
      });
    } finally {
      setPcapBusy(false);
    }
  }, [api, resetInspectionAndFilter, t]);

  const handleSavePcap = useCallback(async () => {
    if (!api) return;
    setPcapBusy(true);
    try {
      const result = await api.savePcap();
      setPacketBanner({ severity: result.ok ? 'success' : 'info', text: result.message });
    } catch (error) {
      setPacketBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: describe(error) })
      });
    } finally {
      setPcapBusy(false);
    }
  }, [api, t]);

  const refreshSystem = useCallback(async () => {
    if (!api) return;
    setBusyDiagnostics(true);
    try {
      setSystem(await api.getSystemInformation());
      setBanner({ severity: 'success', text: t('diag.banner.refreshed') });
    } catch (error) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: describe(error) })
      });
    } finally {
      setBusyDiagnostics(false);
    }
  }, [api, t]);

  const runDiagnostics = useCallback(async () => {
    if (!api || runningDiagnostics) return;
    setRunningDiagnostics(true);
    setBanner(null);
    const pending = createPendingDiagnostics().map((item) => ({
      ...item,
      status: 'RUNNING' as const,
      message: 'Running...'
    }));
    setDiagnostics(pending);

    try {
      const results = await api.runDiagnosticSuite();
      setDiagnostics(results);
      setPersisted(await api.getPersistedState());
      const failed = results.filter((d) => d.status === 'FAILED').length;
      setBanner({
        severity: failed === 0 ? 'success' : 'error',
        text:
          failed === 0
            ? t('diag.banner.allPassed')
            : t('diag.banner.someFailed', { count: failed })
      });
    } catch (error) {
      const message = describe(error);
      setDiagnostics(
        pending.map((item) => ({
          ...item,
          status: 'FAILED',
          message
        }))
      );
      setBanner({ severity: 'error', text: t('error.actionFailed', { reason: message }) });
    } finally {
      setRunningDiagnostics(false);
    }
  }, [api, runningDiagnostics, t]);

  const saveReport = useCallback(async () => {
    if (!api) return;
    setBusyDiagnostics(true);
    try {
      const result = await api.saveReport();
      setBanner({ severity: result.ok ? 'success' : 'info', text: result.message });
    } catch (error) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: describe(error) })
      });
    } finally {
      setBusyDiagnostics(false);
    }
  }, [api, t]);

  const loadReport = useCallback(async () => {
    if (!api) return;
    setBusyDiagnostics(true);
    try {
      const result = await api.loadReport();
      if (result.ok && result.report) {
        setLoadedReport(result.report);
      }
      setBanner({ severity: result.ok ? 'success' : 'info', text: result.message });
    } catch (error) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: describe(error) })
      });
    } finally {
      setBusyDiagnostics(false);
    }
  }, [api, t]);

  const handleThemeChange = useCallback(
    async (next: ThemeName) => {
      setThemePreference(next);
      if (!api) return;
      try {
        const state = await api.setTheme(next);
        setPersisted(state);
        if (next === 'system') {
          const snap = await api.getSnapshot();
          setSystemResolved(snap.resolvedTheme);
        }
      } catch (error) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: describe(error) })
        });
      }
    },
    [api, setSystemResolved, setThemePreference, t]
  );

  const handleLanguageChange = useCallback(
    async (next: AppLanguage) => {
      setLanguage(next);
      if (!api) return;
      try {
        const state = await api.setLanguage(next);
        setPersisted(state);
      } catch (error) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: describe(error) })
        });
      }
    },
    [api, setLanguage, t]
  );

  const handleSaveWiresharkPath = useCallback(
    async (dirPath: string) => {
      if (!api) return;
      try {
        const state = await api.setWiresharkPath(dirPath);
        setPersisted(state);
        setBanner({ severity: 'success', text: t('diag.banner.pathSaved') });
        await refreshCaptureToolsAndAdapters();
      } catch (error) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: describe(error) })
        });
      }
    },
    [api, refreshCaptureToolsAndAdapters, t]
  );

  const handleSaveMaxPacketBuffer = useCallback(
    async (limit: number) => {
      if (!api) return;
      try {
        const state = await api.setMaxPacketBuffer(limit);
        setPersisted(state);
        maxBufferRef.current = state.maxPacketBuffer;
        setBanner({
          severity: 'success',
          text: t('diag.banner.bufferSaved', { limit: state.maxPacketBuffer.toLocaleString() })
        });
      } catch (error) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: describe(error) })
        });
      }
    },
    [api, t]
  );

  const theme = useMemo(() => buildTheme(resolvedTheme), [resolvedTheme]);

  const navigateToDocTarget = useCallback((target: DocTargetPageId) => {
    switch (target) {
      case 'dashboard':
        setNetworkLiveTab('overview');
        setActivePage('network-live');
        break;
      case 'connections':
        setNetworkLiveTab('connections');
        setActivePage('network-live');
        break;
      case 'wireless':
        setNetworkLiveTab('wireless');
        setActivePage('network-live');
        break;
      case 'network-diagnostics':
        setNetworkLiveTab('diagnostics');
        setActivePage('network-live');
        break;
      case 'packet-analyzer':
        setTrafficLabTab('packets');
        setActivePage('traffic-lab');
        break;
      case 'http-analyzer':
        setTrafficLabTab('http');
        setActivePage('traffic-lab');
        break;
      case 'network-scanner':
        setLanSecurityTab('scanner');
        setActivePage('lan-security');
        break;
      case 'topology':
        setLanSecurityTab('topology');
        setActivePage('lan-security');
        break;
      case 'security-reports':
        setLanSecurityTab('security');
        setActivePage('lan-security');
        break;
      case 'settings':
        setActivePage('settings');
        break;
    }
  }, []);

  const handleOpenContextualHelp = useCallback(() => {
    if (activePage !== 'documentation') {
      let target: DocTargetPageId | null = null;
      if (activePage === 'network-live') {
        target =
          networkLiveTab === 'overview'
            ? 'dashboard'
            : networkLiveTab === 'connections'
              ? 'connections'
              : networkLiveTab === 'wireless'
                ? 'wireless'
                : 'network-diagnostics';
      } else if (activePage === 'traffic-lab') {
        target = trafficLabTab === 'packets' ? 'packet-analyzer' : 'http-analyzer';
      } else if (activePage === 'lan-security') {
        target =
          lanSecurityTab === 'scanner'
            ? 'network-scanner'
            : lanSecurityTab === 'topology'
              ? 'topology'
              : 'security-reports';
      } else if (activePage === 'settings') {
        target = 'settings';
      }
      setSelectedDocArticleId(target ? MODULE_DOC_ARTICLE_MAP[target] : 'gs-overview');
    }
    setActivePage('documentation');
  }, [activePage, networkLiveTab, trafficLabTab, lanSecurityTab]);

  const handleOpenLiveLabTarget = useCallback((target: LiveLabJumpTarget) => {
    switch (target) {
      case 'network-live:overview':
        setNetworkLiveTab('overview');
        setActivePage('network-live');
        break;
      case 'network-live:connections':
        setNetworkLiveTab('connections');
        setActivePage('network-live');
        break;
      case 'network-live:wireless':
        setNetworkLiveTab('wireless');
        setActivePage('network-live');
        break;
      case 'network-live:diagnostics':
        setNetworkLiveTab('diagnostics');
        setActivePage('network-live');
        break;
      case 'traffic-lab:packets':
        setTrafficLabTab('packets');
        setActivePage('traffic-lab');
        break;
      case 'traffic-lab:http':
        setTrafficLabTab('http');
        setActivePage('traffic-lab');
        break;
      case 'lan-security:scanner':
        setLanSecurityTab('scanner');
        setActivePage('lan-security');
        break;
      case 'lan-security:topology':
        setLanSecurityTab('topology');
        setActivePage('lan-security');
        break;
      case 'lan-security:security':
        setLanSecurityTab('security');
        setActivePage('lan-security');
        break;
      case 'windows-tools':
        setActivePage('windows-tools');
        break;
      case 'powershell-console':
        setActivePage('powershell-console');
        break;
    }
  }, []);

  const effectiveAiContextPage = useMemo(() => {
    if (activePage === 'network-live') return `network-live:${networkLiveTab}`;
    if (activePage === 'traffic-lab') return `traffic-lab:${trafficLabTab}`;
    if (activePage === 'lan-security') return `lan-security:${lanSecurityTab}`;
    if (activePage === 'knowledge-hub') return `knowledge-hub:${knowledgeHubTab}`;
    return activePage;
  }, [activePage, networkLiveTab, trafficLabTab, lanSecurityTab, knowledgeHubTab]);

  const titleBarTokens = THEME_COLORS[resolvedTheme];

  const titleBarRightControls = (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <Tooltip title={t('ai.loupe.tooltip')}>
        <Button
          size="small"
          variant={loupeActive ? 'contained' : 'outlined'}
          color={loupeActive ? 'secondary' : 'primary'}
          startIcon={<SearchOutlinedIcon sx={{ fontSize: 15 }} />}
          onClick={() => setLoupeActive((prev) => !prev)}
          sx={{
            height: 26,
            px: 1.1,
            py: 0,
            minWidth: 0,
            fontSize: '0.72rem',
            fontWeight: 700,
            textTransform: 'none',
            borderRadius: 1.5,
            borderColor: loupeActive
              ? 'secondary.main'
              : resolvedTheme === 'dark'
                ? 'rgba(56, 139, 253, 0.45)'
                : 'rgba(37, 99, 235, 0.35)'
          }}
        >
          {t('ai.loupe.button')}
        </Button>
      </Tooltip>

      <Tooltip title={t('docs.helpTooltip')}>
        <IconButton
          size="small"
          aria-label={t('docs.helpTooltip')}
          onClick={handleOpenContextualHelp}
          sx={{
            width: 26,
            height: 26,
            borderRadius: 1.5,
            color: activePage === 'documentation' ? 'secondary.main' : 'text.secondary',
            bgcolor:
              activePage === 'documentation'
                ? resolvedTheme === 'dark'
                  ? 'rgba(217,38,169,0.14)'
                  : 'rgba(217,38,169,0.10)'
                : 'transparent',
            '&:hover': {
              color: 'primary.main',
              bgcolor:
                resolvedTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(16,24,40,0.06)'
            }
          }}
        >
          <HelpOutlineOutlinedIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Tooltip>

      <ToggleButtonGroup
        size="small"
        exclusive
        value={language}
        aria-label={t('settings.language.title')}
        onChange={(_event, next: AppLanguage | null) => {
          if (next) void handleLanguageChange(next);
        }}
        sx={{
          height: 26,
          bgcolor: resolvedTheme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(16,24,40,0.04)',
          borderRadius: 1.5,
          p: '2px',
          '& .MuiToggleButton-root': {
            border: 0,
            borderRadius: '6px !important',
            px: 0.85,
            py: 0.25,
            fontSize: '0.7rem',
            fontWeight: 700,
            lineHeight: 1,
            color: 'text.secondary',
            '&.Mui-selected': {
              bgcolor: titleBarTokens.surface,
              color: titleBarTokens.primaryText,
              boxShadow:
                resolvedTheme === 'dark'
                  ? '0 1px 2px rgba(0,0,0,0.45)'
                  : '0 1px 2px rgba(16,24,40,0.12)',
              '&:hover': {
                bgcolor: titleBarTokens.surface
              }
            }
          }
        }}
      >
        <ToggleButton value="en" aria-label="English">
          EN
        </ToggleButton>
        <ToggleButton value="ru" aria-label="Русский">
          RU
        </ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );

  const titleBarLogo = (
    <Typography
      component="div"
      aria-label={APP_NAME}
      sx={{
        display: 'inline-flex',
        alignItems: 'baseline',
        fontWeight: 600,
        fontSize: '1.08rem',
        letterSpacing: '0.03em',
        lineHeight: 1,
        userSelect: 'none'
      }}
    >
      <Box
        component="span"
        sx={{ color: resolvedTheme === 'dark' ? '#3b82f6' : '#2563eb' }}
      >
        MENTOR
      </Box>
      <Box
        component="span"
        sx={{ color: resolvedTheme === 'dark' ? '#f8fafc' : '#64748b' }}
      >
        I
      </Box>
      <Box
        component="span"
        sx={{ color: resolvedTheme === 'dark' ? '#ec228b' : '#db2777' }}
      >
        UM
      </Box>
    </Typography>
  );

  const statusCaptureText = captureStatus.openedFileName
    ? t('packet.offlineFileBadge', { file: captureStatus.openedFileName })
    : captureStatus.state === 'running'
      ? t('status.capture.running', {
          adapter: captureStatus.adapterLabel ?? captureStatus.interfaceId ?? ''
        })
      : captureStatus.state === 'starting'
        ? t('status.capture.starting')
        : captureStatus.state === 'stopping'
          ? t('status.capture.stopping')
          : captureStatus.state === 'error'
            ? t('status.capture.error')
            : t('status.capture.idle');

  const statusBarContent = (
    <>
      <Typography variant="caption" color="text.secondary">
        {statusCaptureText}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {t('status.packets', { count: captureStatus.totalCaptured.toLocaleString() })}
      </Typography>
      {captureStatus.state === 'running' && (
        <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 600 }}>
          {t('status.rate', { rate: captureStatus.packetsPerSecond })}
        </Typography>
      )}
      {captureEnv && (
        <Typography
          variant="caption"
          color={captureEnv.ready ? 'success.main' : 'error.main'}
          sx={{ fontWeight: 500 }}
        >
          {captureEnv.ready ? t('status.engineReady') : t('status.engineMissing')}
        </Typography>
      )}
      {persisted && (
        <Typography variant="caption" color="text.secondary">
          {t('status.launchCount', { count: persisted.launchCount })}
        </Typography>
      )}
    </>
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <AppShell
        title={APP_NAME}
        subtitle={t('app.subtitle')}
        logo={titleBarLogo}
        version={runtime?.applicationVersion || APP_VERSION}
        themePreference={themePreference}
        resolvedTheme={resolvedTheme}
        onThemeChange={(next) => void handleThemeChange(next)}
        titleBarRight={titleBarRightControls}
        titleBarLabels={{
          themeAriaLabel: t('theme.ariaLabel'),
          lightTooltip: t('theme.light'),
          darkTooltip: t('theme.dark'),
          systemTooltip: t('theme.system')
        }}
        navGroups={navGroups}
        footerNavItems={footerNavItems}
        activeNavId={activePage}
        onNavSelect={(id) => setActivePage(id as PageId)}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
        sidebarSectionLabel={t('nav.section')}
        sidebarExpandLabel={t('nav.expandSidebar')}
        sidebarCollapseLabel={t('nav.collapseSidebar')}
        statusBar={statusBarContent}
        fullHeight={
          activePage === 'learning-track' ||
          activePage === 'windows-explorer' ||
          activePage === 'network-explorer' ||
          (activePage === 'traffic-lab' && trafficLabTab === 'packets') ||
          activePage === 'documentation' ||
          activePage === 'knowledge-hub' ||
          activePage === 'powershell-console' ||
          activePage === 'windows-tools'
        }
      >
        <ErrorBoundary
          resetKey={effectiveAiContextPage}
          title={t('error.boundary.title')}
          description={t('error.boundary.desc')}
          reloadLabel={t('error.boundary.reload')}
        >
          <Suspense
            fallback={
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ py: 4, px: 1 }}>
                <CircularProgress size={18} />
                <Typography variant="body2" color="text.secondary">
                  {t('common.loadingView')}
                </Typography>
              </Stack>
            }
          >
            {activePage === 'studio-home' ? (
              <StudioHomeView
                resolvedTheme={resolvedTheme}
                captureEnv={captureEnv}
                onOpenWindowsExplorer={() => setActivePage('windows-explorer')}
                onOpenNetworkExplorer={() => setActivePage('network-explorer')}
                onOpenLearningTrack={() => setActivePage('learning-track')}
                onOpenNetworkLive={(tab = 'overview') => {
                  setNetworkLiveTab(tab);
                  setActivePage('network-live');
                }}
                onOpenTrafficLab={(tab = 'packets') => {
                  setTrafficLabTab(tab);
                  setActivePage('traffic-lab');
                }}
                onOpenLanSecurity={(tab = 'scanner') => {
                  setLanSecurityTab(tab);
                  setActivePage('lan-security');
                }}
                onOpenWindowsTools={() => setActivePage('windows-tools')}
                onOpenKnowledgeHub={(tab = 'wiki') => {
                  setKnowledgeHubTab(tab);
                  setActivePage('knowledge-hub');
                }}
                onOpenConsole={() => setActivePage('powershell-console')}
                onStartLoupe={() => setLoupeActive(true)}
                onAskMentorPrompt={(text) =>
                  setPendingMentorPrompt({ id: `home-${Date.now()}`, text })
                }
                onContinueSession={(session) => setRestoreMentorSession(session)}
              />
            ) : activePage === 'learning-track' ? (
              <LearningTrackView
                resolvedTheme={resolvedTheme}
                onJumpToWindowsNode={(winId) => {
                  setWindowsFocusNodeId(winId);
                  setActivePage('windows-explorer');
                }}
                onJumpToNetworkNode={(netId) => {
                  setNetworkFocusNodeId(netId);
                  setActivePage('network-explorer');
                }}
                onOpenLiveLab={handleOpenLiveLabTarget}
                onOpenInConsole={(payload) => {
                  setConsolePrefill(payload);
                  setActivePage('powershell-console');
                }}
                onAskMentor={(text) =>
                  setPendingMentorPrompt({ id: `track-${Date.now()}`, text })
                }
                onContextChange={setLearningTrackContext}
              />
            ) : activePage === 'windows-explorer' ? (
              <WindowsExplorerView
                resolvedTheme={resolvedTheme}
                initialFocusNodeId={windowsFocusNodeId}
                onConsumeFocusNode={() => setWindowsFocusNodeId(null)}
                onJumpToNetworkNode={(netId) => {
                  setNetworkFocusNodeId(netId);
                  setActivePage('network-explorer');
                }}
                onOpenLiveLab={handleOpenLiveLabTarget}
                onOpenInConsole={(payload) => {
                  setConsolePrefill(payload);
                  setActivePage('powershell-console');
                }}
                onAskMentor={(text) =>
                  setPendingMentorPrompt({ id: `winexp-${Date.now()}`, text })
                }
                onContextChange={setWindowsExplorerContext}
              />
            ) : activePage === 'network-explorer' ? (
              <NetworkExplorerView
                resolvedTheme={resolvedTheme}
                initialFocusNodeId={networkFocusNodeId}
                onConsumeFocusNode={() => setNetworkFocusNodeId(null)}
                onJumpToWindowsNode={(winId) => {
                  setWindowsFocusNodeId(winId);
                  setActivePage('windows-explorer');
                }}
                onOpenLiveLab={handleOpenLiveLabTarget}
                onOpenInConsole={(payload) => {
                  setConsolePrefill(payload);
                  setActivePage('powershell-console');
                }}
                onAskMentor={(text) =>
                  setPendingMentorPrompt({ id: `netexp-${Date.now()}`, text })
                }
                onContextChange={setNetworkExplorerContext}
              />
            ) : activePage === 'network-live' ? (
              <Box>
                <LiveLabTabBar
                  value={networkLiveTab}
                  onChange={setNetworkLiveTab}
                  tabs={[
                    { id: 'overview', label: t('nav.dashboard'), icon: <DashboardOutlinedIcon /> },
                    { id: 'connections', label: t('nav.connections'), icon: <CompareArrowsOutlinedIcon /> },
                    { id: 'wireless', label: t('nav.wireless'), icon: <WifiOutlinedIcon /> },
                    { id: 'diagnostics', label: t('nav.networkDiagnostics'), icon: <NetworkCheckOutlinedIcon /> }
                  ]}
                />
                {networkLiveTab === 'overview' ? (
                  <DashboardView
                    telemetry={telemetry}
                    history={throughputHistory}
                    loading={telemetryLoading}
                    pollingEnabled={dashboardPolling}
                    onTogglePolling={setDashboardPolling}
                    onRefresh={() => void pollTelemetry(true)}
                    captureEnv={captureEnv}
                    captureStatus={captureStatus}
                    topApps={topApps}
                    securitySummary={securitySummary}
                    speedTest={speedTest}
                    onStartSpeedTest={() => void handleStartSpeedTest()}
                    onStopSpeedTest={() => void handleStopSpeedTest()}
                    onOpenPacketAnalyzer={() => navigateToDocTarget('packet-analyzer')}
                    onOpenScanner={() => navigateToDocTarget('network-scanner')}
                    onOpenConnections={() => setNetworkLiveTab('connections')}
                    onOpenTopology={() => navigateToDocTarget('topology')}
                    onOpenHttp={() => navigateToDocTarget('http-analyzer')}
                    onOpenSecurity={() => navigateToDocTarget('security-reports')}
                    onOpenDiagnostics={() => setNetworkLiveTab('diagnostics')}
                    resolvedTheme={resolvedTheme}
                  />
                ) : networkLiveTab === 'connections' ? (
                  <ConnectionMonitorView />
                ) : networkLiveTab === 'wireless' ? (
                  <WirelessAnalyzerView resolvedTheme={resolvedTheme} />
                ) : (
                  <NetworkDiagnosticsView
                    defaultGateway={telemetry?.defaultGateway}
                    resolvedTheme={resolvedTheme}
                  />
                )}
              </Box>
            ) : activePage === 'traffic-lab' ? (
              <Box
                sx={
                  trafficLabTab === 'packets'
                    ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }
                    : undefined
                }
              >
                <LiveLabTabBar
                  value={trafficLabTab}
                  onChange={setTrafficLabTab}
                  tabs={[
                    { id: 'packets', label: t('nav.packetAnalyzer'), icon: <RadarOutlinedIcon /> },
                    { id: 'http', label: t('nav.httpAnalyzer'), icon: <HttpOutlinedIcon /> }
                  ]}
                />
                {trafficLabTab === 'packets' ? (
                  <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                    <PacketAnalyzerView
                      captureEnv={captureEnv}
                      adapters={adapters}
                      adaptersLoading={adaptersLoading}
                      selectedAdapterId={selectedAdapterId}
                      onSelectAdapter={setSelectedAdapterId}
                      onRefreshAdapters={() => void refreshCaptureToolsAndAdapters()}
                      captureStatus={captureStatus}
                      packets={packets}
                      bufferTrimmed={bufferTrimmed}
                      maxPacketBuffer={persisted?.maxPacketBuffer ?? APP_CONFIG.capture.defaultMaxBuffer}
                      errorMessage={captureError}
                      onDismissError={() => setCaptureError(null)}
                      actionBanner={packetBanner}
                      onDismissActionBanner={() => setPacketBanner(null)}
                      onStartCapture={() => void handleStartCapture()}
                      onStopCapture={() => void handleStopCapture()}
                      onRestartCapture={() => void handleRestartCapture()}
                      onClearPackets={handleClearPackets}
                      onOpenPcap={() => void handleOpenPcap()}
                      onSavePcap={() => void handleSavePcap()}
                      pcapBusy={pcapBusy}
                      selectedPacketNo={selectedPacketNo}
                      dissection={dissection}
                      dissectionLoading={dissectionLoading}
                      onSelectPacket={(packet) => void handleSelectPacket(packet)}
                      displayFilterActive={displayFilterActive}
                      displayFilterMatchedSet={displayFilterMatchedSet}
                      displayFilterError={displayFilterError}
                      displayFilterLoading={displayFilterLoading}
                      onApplyDisplayFilter={(expr) => void handleApplyDisplayFilter(expr)}
                      onClearDisplayFilter={handleClearDisplayFilter}
                      onOpenSettings={() => setActivePage('settings')}
                      resolvedTheme={resolvedTheme}
                    />
                  </Box>
                ) : (
                  <HttpAnalyzerView />
                )}
              </Box>
            ) : activePage === 'lan-security' ? (
              <Box>
                <LiveLabTabBar
                  value={lanSecurityTab}
                  onChange={setLanSecurityTab}
                  tabs={[
                    { id: 'scanner', label: t('nav.networkScanner'), icon: <TravelExploreOutlinedIcon /> },
                    { id: 'topology', label: t('nav.topology'), icon: <AccountTreeOutlinedIcon /> },
                    { id: 'security', label: t('nav.securityReports'), icon: <SecurityOutlinedIcon /> }
                  ]}
                />
                {lanSecurityTab === 'scanner' ? (
                  <NetworkScannerView />
                ) : lanSecurityTab === 'topology' ? (
                  <NetworkTopologyView resolvedTheme={resolvedTheme} />
                ) : (
                  <SecurityReportsView />
                )}
              </Box>
            ) : activePage === 'windows-tools' ? (
              <WindowsToolsView
                onOpenInConsole={(payload) => {
                  setConsolePrefill(payload);
                  setActivePage('powershell-console');
                }}
              />
            ) : activePage === 'knowledge-hub' ? (
              <KnowledgeHubView
                activeTab={knowledgeHubTab}
                onTabChange={setKnowledgeHubTab}
                resolvedTheme={resolvedTheme}
                onOpenInConsole={(payload) => {
                  setConsolePrefill(payload);
                  setActivePage('powershell-console');
                }}
                onContinueSession={(session) => setRestoreMentorSession(session)}
                onAskMentorPrompt={(text) =>
                  setPendingMentorPrompt({ id: `ask-${Date.now()}`, text })
                }
              />
            ) : activePage === 'powershell-console' ? (
              <PowerShellConsoleView
                prefill={consolePrefill}
                onConsumePrefill={() => setConsolePrefill(null)}
                onOpenKnowledgeBase={() => {
                  setKnowledgeHubTab('commands');
                  setActivePage('knowledge-hub');
                }}
                onAskMentor={(text) =>
                  setPendingMentorPrompt({ id: `ps-${Date.now()}`, text })
                }
              />
            ) : activePage === 'documentation' ? (
              <DocumentationView
                selectedArticleId={selectedDocArticleId}
                onSelectArticle={setSelectedDocArticleId}
                onOpenModule={navigateToDocTarget}
              />
            ) : (
              <SettingsPage
                themePreference={themePreference}
                resolvedTheme={resolvedTheme}
                onThemeChange={(next) => void handleThemeChange(next)}
                language={language}
                onLanguageChange={(next) => void handleLanguageChange(next)}
                sidebarCollapsed={sidebarCollapsed}
                onToggleSidebar={toggleSidebar}
                captureEnv={captureEnv}
                captureEnvLoading={captureEnvLoading}
                wiresharkPath={persisted?.wiresharkPath ?? ''}
                maxPacketBuffer={persisted?.maxPacketBuffer ?? APP_CONFIG.capture.defaultMaxBuffer}
                onRecheckCaptureEnv={() => void refreshCaptureToolsAndAdapters()}
                onSaveWiresharkPath={(path) => void handleSaveWiresharkPath(path)}
                onSaveMaxPacketBuffer={(limit) => void handleSaveMaxPacketBuffer(limit)}
                system={system}
                runtime={runtime}
                diagnostics={diagnostics}
                loadedReport={loadedReport}
                runningDiagnostics={runningDiagnostics}
                busyDiagnostics={busyDiagnostics}
                banner={banner}
                onDismissBanner={() => setBanner(null)}
                onRefreshSystem={() => void refreshSystem()}
                onRunDiagnostics={() => void runDiagnostics()}
                onSaveReport={() => void saveReport()}
                onLoadReport={() => void loadReport()}
                onCloseReport={() => setLoadedReport(null)}
                aiSettings={aiSettings}
                onAiSettingsUpdated={setAiSettings}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      </AppShell>
      <AiMentorWidget
        aiSettings={aiSettings}
        activePage={effectiveAiContextPage}
        mentorContext={
          activePage === 'windows-explorer'
            ? windowsExplorerContext
            : activePage === 'network-explorer'
              ? networkExplorerContext
              : activePage === 'learning-track'
                ? learningTrackContext
                : undefined
        }
        resolvedTheme={resolvedTheme}
        sidebarCollapsed={sidebarCollapsed}
        loupeActive={loupeActive}
        pendingLoupe={pendingLoupe}
        restoreSession={restoreMentorSession}
        pendingPrompt={pendingMentorPrompt}
        onConsumePendingLoupe={() => setPendingLoupe(null)}
        onConsumeRestoreSession={() => setRestoreMentorSession(null)}
        onConsumePendingPrompt={() => setPendingMentorPrompt(null)}
        onStartLoupe={() => setLoupeActive(true)}
        onOpenSettings={() => setActivePage('settings')}
        onOpenInConsole={(payload) => {
          setConsolePrefill(payload);
          setActivePage('powershell-console');
        }}
      />
      <LoupeOverlay
        active={loupeActive}
        resolvedTheme={resolvedTheme}
        onCancel={() => setLoupeActive(false)}
        onComplete={(attachment) => {
          setLoupeActive(false);
          setPendingLoupe(attachment);
        }}
      />
    </ThemeProvider>
  );
}

export default function App() {
  const [language, setLanguage] = useState<AppLanguage>('en');
  return (
    <I18nProvider language={language} onChangeLanguage={setLanguage}>
      <AppContent />
    </I18nProvider>
  );
}
