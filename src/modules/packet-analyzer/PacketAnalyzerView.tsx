import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import ReplayIcon from '@mui/icons-material/Replay';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import ClearIcon from '@mui/icons-material/Clear';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import ViewAgendaOutlinedIcon from '@mui/icons-material/ViewAgendaOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SensorsIcon from '@mui/icons-material/Sensors';
import { useI18n } from '../../renderer/i18n';
import { matchesPacketFilter } from '../../shared/captureParsers';
import type {
  CaptureEnvironmentStatus,
  CaptureStatusSnapshot,
  CapturedPacketSummary,
  NetworkAdapterInfo,
  PacketDetailNode,
  PacketDissectionResult
} from '../../shared/captureTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { PacketBytesHexView } from './PacketBytesHexView';
import { PacketDetailsTree } from './PacketDetailsTree';
import { TrafficStatsPanel } from './TrafficStatsPanel';
import { VirtualizedPacketTable } from './VirtualizedPacketTable';

export interface PacketAnalyzerBanner {
  severity: 'success' | 'error' | 'info';
  text: string;
}

export interface PacketAnalyzerViewProps {
  captureEnv: CaptureEnvironmentStatus | null;
  adapters: NetworkAdapterInfo[];
  adaptersLoading: boolean;
  selectedAdapterId: string;
  onSelectAdapter: (id: string) => void;
  onRefreshAdapters: () => void;
  captureStatus: CaptureStatusSnapshot;
  packets: CapturedPacketSummary[];
  bufferTrimmed: boolean;
  maxPacketBuffer: number;
  errorMessage: string | null;
  onDismissError: () => void;
  actionBanner: PacketAnalyzerBanner | null;
  onDismissActionBanner: () => void;
  onStartCapture: () => void;
  onStopCapture: () => void;
  onRestartCapture: () => void;
  onClearPackets: () => void;
  onOpenPcap: () => void;
  onSavePcap: () => void;
  pcapBusy: boolean;
  selectedPacketNo: number | null;
  dissection: PacketDissectionResult | null;
  dissectionLoading: boolean;
  onSelectPacket: (packet: CapturedPacketSummary) => void;
  displayFilterActive: string;
  displayFilterMatchedSet: Set<number> | null;
  displayFilterError: string | null;
  displayFilterLoading: boolean;
  onApplyDisplayFilter: (expression: string) => void;
  onClearDisplayFilter: () => void;
  onOpenSettings: () => void;
  resolvedTheme: ResolvedTheme;
}

const PROTOCOL_PRESETS = ['TCP', 'UDP', 'DNS', 'HTTP', 'TLS', 'ARP', 'ICMP', 'DHCP'] as const;

export function PacketAnalyzerView({
  captureEnv,
  adapters,
  adaptersLoading,
  selectedAdapterId,
  onSelectAdapter,
  onRefreshAdapters,
  captureStatus,
  packets,
  bufferTrimmed,
  maxPacketBuffer,
  errorMessage,
  onDismissError,
  actionBanner,
  onDismissActionBanner,
  onStartCapture,
  onStopCapture,
  onRestartCapture,
  onClearPackets,
  onOpenPcap,
  onSavePcap,
  pcapBusy,
  selectedPacketNo,
  dissection,
  dissectionLoading,
  onSelectPacket,
  displayFilterActive,
  displayFilterMatchedSet,
  displayFilterError,
  displayFilterLoading,
  onApplyDisplayFilter,
  onClearDisplayFilter,
  onOpenSettings,
  resolvedTheme
}: PacketAnalyzerViewProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];

  const [quickFilter, setQuickFilter] = useState('');
  const [protocolPreset, setProtocolPreset] = useState<string>('');
  const [displayFilterDraft, setDisplayFilterDraft] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [showStats, setShowStats] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [selectedDetailNode, setSelectedDetailNode] = useState<PacketDetailNode | null>(null);
  const [splitPercent, setSplitPercent] = useState(54);

  const panesContainerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setSelectedDetailNode(null);
  }, [selectedPacketNo, dissection]);

  useEffect(() => {
    setDisplayFilterDraft(displayFilterActive);
  }, [displayFilterActive]);

  const handleSplitterMouseDown = useCallback(() => {
    draggingRef.current = true;
    const onMove = (event: MouseEvent) => {
      if (!draggingRef.current || !panesContainerRef.current) return;
      const rect = panesContainerRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const rel = ((event.clientY - rect.top) / rect.height) * 100;
      setSplitPercent(Math.max(25, Math.min(75, Math.round(rel))));
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  const isRunning = captureStatus.state === 'running' || captureStatus.state === 'starting';
  const isTransitioning = captureStatus.state === 'starting' || captureStatus.state === 'stopping';
  const engineReady = captureEnv ? captureEnv.ready : true;

  const filteredPackets = useMemo(() => {
    return packets.filter((packet) => {
      if (displayFilterMatchedSet && !displayFilterMatchedSet.has(packet.no)) {
        return false;
      }
      if (protocolPreset) {
        const upper = packet.protocol.toUpperCase();
        if (protocolPreset === 'TLS') {
          if (!upper.includes('TLS') && !upper.includes('SSL') && !upper.includes('QUIC')) {
            return false;
          }
        } else if (!upper.includes(protocolPreset)) {
          return false;
        }
      }
      if (quickFilter.trim() && !matchesPacketFilter(packet, quickFilter)) {
        return false;
      }
      return true;
    });
  }, [packets, displayFilterMatchedSet, protocolPreset, quickFilter]);

  const statusChip = useMemo(() => {
    if (captureStatus.openedFileName && !isRunning) {
      return {
        label: t('packet.offlineFileBadge', { file: captureStatus.openedFileName }),
        color: 'primary' as const,
        sx: undefined
      };
    }
    if (captureStatus.state === 'running') {
      return {
        label: t('status.capture.running', {
          adapter: captureStatus.adapterLabel ?? captureStatus.interfaceId ?? ''
        }),
        color: 'secondary' as const,
        sx: {
          bgcolor: tokens.accentMagentaBg,
          color: tokens.accentMagenta,
          borderColor: tokens.accentMagentaBorder
        }
      };
    }
    if (captureStatus.state === 'starting') {
      return { label: t('status.capture.starting'), color: 'default' as const, sx: undefined };
    }
    if (captureStatus.state === 'stopping') {
      return { label: t('status.capture.stopping'), color: 'default' as const, sx: undefined };
    }
    if (captureStatus.state === 'error') {
      return { label: t('status.capture.error'), color: 'error' as const, sx: undefined };
    }
    return { label: t('status.capture.idle'), color: 'default' as const, sx: undefined };
  }, [captureStatus, isRunning, t, tokens]);

  const adapterStatusLabel = (status: NetworkAdapterInfo['status']): string => {
    if (status === 'Up') return t('packet.adapter.up');
    if (status === 'Disconnected') return t('packet.adapter.disconnected');
    if (status === 'Loopback') return t('packet.adapter.loopback');
    return t('packet.adapter.unknown');
  };

  const highlightPos = selectedDetailNode?.pos ?? 0;
  const highlightSize = selectedDetailNode?.size ?? 0;

  return (
    <Stack spacing={1.25} sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
        sx={{ flexShrink: 0 }}
      >
        <Box>
          <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
            {t('packet.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('packet.subtitle')}
          </Typography>
        </Box>

        <Chip
          size="small"
          icon={<SensorsIcon sx={{ fontSize: 16 }} />}
          label={statusChip.label}
          variant="outlined"
          color={statusChip.color}
          sx={statusChip.sx}
        />
      </Stack>

      {/* Toolbar card */}
      <Card sx={{ flexShrink: 0 }}>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack spacing={1.1}>
            {/* Row 1: Adapter selector + Capture Controls + PCAP & Panel Actions */}
            <Stack
              direction={{ xs: 'column', lg: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', lg: 'center' }}
            >
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flex: 1, minWidth: 230 }}>
                <FormControl size="small" fullWidth>
                  <Select
                    displayEmpty
                    value={selectedAdapterId}
                    disabled={isRunning || adaptersLoading || adapters.length === 0}
                    onChange={(event) => onSelectAdapter(String(event.target.value))}
                    aria-label={t('packet.adapterLabel')}
                    renderValue={(value) => {
                      if (!value) {
                        return (
                          <Typography variant="body2" color="text.secondary">
                            {adapters.length === 0
                              ? t('packet.noAdapters')
                              : t('packet.adapterPlaceholder')}
                          </Typography>
                        );
                      }
                      const found = adapters.find((a) => a.id === value);
                      if (!found) return value;
                      const ip = found.ipv4[0] ?? t('packet.adapter.noIp');
                      return `${found.friendlyName} (${ip} · ${adapterStatusLabel(found.status)})`;
                    }}
                  >
                    {adapters.map((adapter) => {
                      const ip = adapter.ipv4[0] ?? t('packet.adapter.noIp');
                      return (
                        <MenuItem key={adapter.id} value={adapter.id}>
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            justifyContent="space-between"
                            sx={{ width: '100%' }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                                {adapter.friendlyName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap display="block">
                                {adapter.description} · {ip}
                                {adapter.linkSpeed ? ` · ${adapter.linkSpeed}` : ''}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={adapterStatusLabel(adapter.status)}
                              color={
                                adapter.status === 'Up'
                                  ? 'success'
                                  : adapter.status === 'Loopback'
                                    ? 'info'
                                    : 'default'
                              }
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.68rem', flexShrink: 0 }}
                            />
                          </Stack>
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>

                <Tooltip title={t('packet.refreshAdapters')}>
                  <span>
                    <IconButton
                      size="small"
                      onClick={onRefreshAdapters}
                      disabled={isRunning || adaptersLoading}
                      aria-label={t('packet.refreshAdapters')}
                    >
                      {adaptersLoading ? (
                        <CircularProgress size={16} />
                      ) : (
                        <RefreshIcon fontSize="small" />
                      )}
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>

              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  startIcon={<PlayArrowIcon />}
                  disabled={!engineReady || !selectedAdapterId || isRunning || isTransitioning}
                  onClick={onStartCapture}
                >
                  {t('packet.start')}
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  startIcon={<StopIcon />}
                  disabled={!isRunning || captureStatus.state === 'stopping'}
                  onClick={onStopCapture}
                >
                  {t('packet.stop')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ReplayIcon />}
                  disabled={!engineReady || !selectedAdapterId || isTransitioning}
                  onClick={onRestartCapture}
                >
                  {t('packet.restart')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DeleteSweepOutlinedIcon />}
                  disabled={packets.length === 0}
                  onClick={onClearPackets}
                >
                  {t('packet.clear')}
                </Button>

                <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<FolderOpenOutlinedIcon />}
                  disabled={isRunning || pcapBusy || !captureEnv?.tshark.found}
                  onClick={onOpenPcap}
                >
                  {t('packet.openPcap')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<SaveOutlinedIcon />}
                  disabled={!captureStatus.hasCaptureFile || isRunning || pcapBusy}
                  onClick={onSavePcap}
                >
                  {t('packet.savePcap')}
                </Button>
                <Button
                  size="small"
                  variant={showStats ? 'contained' : 'outlined'}
                  color={showStats ? 'primary' : 'inherit'}
                  startIcon={<BarChartOutlinedIcon />}
                  onClick={() => setShowStats((prev) => !prev)}
                >
                  {t('packet.statsToggle')}
                </Button>
                <Button
                  size="small"
                  variant={showInspector ? 'contained' : 'outlined'}
                  color={showInspector ? 'primary' : 'inherit'}
                  startIcon={<ViewAgendaOutlinedIcon />}
                  onClick={() => setShowInspector((prev) => !prev)}
                >
                  {t('packet.inspectorToggle')}
                </Button>
              </Stack>
            </Stack>

            {/* Row 2: Wireshark Display Filter (-Y) + Quick Search */}
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', md: 'flex-start' }}
            >
              <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ flex: 1.25 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder={t('packet.displayFilterPlaceholder')}
                  value={displayFilterDraft}
                  error={Boolean(displayFilterError)}
                  helperText={displayFilterError ?? undefined}
                  disabled={!captureStatus.hasCaptureFile || displayFilterLoading}
                  onChange={(event) => setDisplayFilterDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      onApplyDisplayFilter(displayFilterDraft);
                    }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <FilterAltOutlinedIcon
                          sx={{
                            fontSize: 17,
                            color: displayFilterActive ? 'success.main' : 'text.secondary'
                          }}
                        />
                      </InputAdornment>
                    ),
                    endAdornment: displayFilterDraft ? (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setDisplayFilterDraft('');
                            onClearDisplayFilter();
                          }}
                        >
                          <ClearIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </InputAdornment>
                    ) : undefined
                  }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  disabled={!captureStatus.hasCaptureFile || displayFilterLoading}
                  onClick={() => onApplyDisplayFilter(displayFilterDraft)}
                  sx={{ height: 40, flexShrink: 0 }}
                >
                  {displayFilterLoading ? <CircularProgress size={14} /> : t('packet.applyFilter')}
                </Button>
              </Stack>

              <TextField
                size="small"
                placeholder={t('packet.filterPlaceholder')}
                value={quickFilter}
                onChange={(event) => setQuickFilter(event.target.value)}
                sx={{ flex: 1 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: quickFilter ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setQuickFilter('')}>
                        <ClearIcon sx={{ fontSize: 15 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined
                }}
              />
            </Stack>

            {/* Row 3: Protocol Presets + Counters + Auto-scroll */}
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1}
              alignItems={{ xs: 'flex-start', md: 'center' }}
              justifyContent="space-between"
            >
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap alignItems="center">
                <Chip
                  size="small"
                  label={t('packet.preset.all')}
                  clickable
                  color={protocolPreset === '' ? 'primary' : 'default'}
                  variant={protocolPreset === '' ? 'filled' : 'outlined'}
                  onClick={() => setProtocolPreset('')}
                  sx={{ height: 22, fontSize: '0.72rem' }}
                />
                {PROTOCOL_PRESETS.map((proto) => (
                  <Chip
                    key={proto}
                    size="small"
                    label={proto}
                    clickable
                    color={protocolPreset === proto ? 'secondary' : 'default'}
                    variant={protocolPreset === proto ? 'filled' : 'outlined'}
                    onClick={() => setProtocolPreset((prev) => (prev === proto ? '' : proto))}
                    sx={{ height: 22, fontSize: '0.72rem' }}
                  />
                ))}
                {displayFilterActive && displayFilterMatchedSet && (
                  <Chip
                    size="small"
                    color="success"
                    variant="outlined"
                    label={t('packet.filterActive', { count: displayFilterMatchedSet.size })}
                    onDelete={() => {
                      setDisplayFilterDraft('');
                      onClearDisplayFilter();
                    }}
                    sx={{ height: 22, fontSize: '0.72rem' }}
                  />
                )}
              </Stack>

              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${t('packet.stats.captured')}: ${captureStatus.totalCaptured.toLocaleString()}`}
                  sx={{ height: 22 }}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${t('packet.stats.displayed')}: ${filteredPackets.length.toLocaleString()}`}
                  sx={{ height: 22 }}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  color={captureStatus.packetsPerSecond > 0 ? 'primary' : 'default'}
                  label={t('packet.stats.pktPerSec', { rate: captureStatus.packetsPerSecond })}
                  sx={{ height: 22 }}
                />
                <FormControlLabel
                  sx={{ ml: 0.25, mr: 0 }}
                  control={
                    <Switch
                      size="small"
                      checked={autoScroll}
                      onChange={(_e, checked) => setAutoScroll(checked)}
                    />
                  }
                  label={<Typography variant="caption">{t('packet.autoScroll')}</Typography>}
                />
              </Stack>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Alerts */}
      {errorMessage && (
        <Alert
          severity="error"
          variant="outlined"
          onClose={onDismissError}
          action={
            <Button size="small" color="inherit" onClick={onOpenSettings}>
              {t('packet.openSettings')}
            </Button>
          }
          sx={{ py: 0.25, flexShrink: 0 }}
        >
          {errorMessage}
        </Alert>
      )}

      {actionBanner && (
        <Alert
          severity={actionBanner.severity}
          variant="outlined"
          onClose={onDismissActionBanner}
          sx={{ py: 0.25, flexShrink: 0 }}
        >
          {actionBanner.text}
        </Alert>
      )}

      {bufferTrimmed && (
        <Alert severity="info" variant="outlined" sx={{ py: 0.15, flexShrink: 0 }}>
          <Typography variant="caption">
            {t('packet.bufferNotice', { limit: maxPacketBuffer.toLocaleString() })}
          </Typography>
        </Alert>
      )}

      {/* Optional Traffic Statistics Panel */}
      {showStats && <TrafficStatsPanel packets={filteredPackets} />}

      {/* 3-Pane Main Workspace */}
      {!engineReady && packets.length === 0 ? (
        <Card sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
          <Stack spacing={1.5} alignItems="center" sx={{ maxWidth: 480, textAlign: 'center', p: 3 }}>
            <SettingsOutlinedIcon sx={{ fontSize: 36, color: 'secondary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {t('packet.empty.missingToolsTitle')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('packet.empty.missingToolsBody')}
            </Typography>
            {captureEnv?.summaryError && (
              <Typography variant="caption" color="error">
                {captureEnv.summaryError}
              </Typography>
            )}
            <Button variant="contained" onClick={onOpenSettings} startIcon={<SettingsOutlinedIcon />}>
              {t('packet.openSettings')}
            </Button>
          </Stack>
        </Card>
      ) : (
        <Box
          ref={panesContainerRef}
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {/* Top Pane: Packet List */}
          <Box
            sx={{
              flex: showInspector ? `0 0 ${splitPercent}%` : '1 1 100%',
              minHeight: 120,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {filteredPackets.length === 0 ? (
              <Card sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
                <Stack spacing={1} alignItems="center" sx={{ maxWidth: 440, textAlign: 'center', p: 2.5 }}>
                  <SensorsIcon
                    sx={{
                      fontSize: 32,
                      color: isRunning ? tokens.accentMagenta : 'primary.main'
                    }}
                  />
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {packets.length > 0
                      ? t('packet.empty.filteredTitle')
                      : isRunning
                        ? t('packet.empty.capturingTitle')
                        : t('packet.empty.readyTitle')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {packets.length > 0
                      ? t('packet.empty.filteredBody')
                      : isRunning
                        ? t('packet.empty.capturingBody', {
                            adapter: captureStatus.adapterLabel ?? selectedAdapterId
                          })
                        : t('packet.empty.readyBody')}
                  </Typography>
                </Stack>
              </Card>
            ) : (
              <VirtualizedPacketTable
                packets={filteredPackets}
                selectedNo={selectedPacketNo}
                onSelect={onSelectPacket}
                autoScroll={autoScroll}
                resolvedTheme={resolvedTheme}
              />
            )}
          </Box>

          {/* Draggable Horizontal Splitter + Bottom Dual Inspector (Details Tree + HEX/ASCII) */}
          {showInspector && (
            <>
              <Box
                onMouseDown={handleSplitterMouseDown}
                sx={{
                  height: 8,
                  flexShrink: 0,
                  cursor: 'row-resize',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  '&:hover > div': {
                    bgcolor: tokens.primary
                  }
                }}
              >
                <Box
                  sx={{
                    width: 48,
                    height: 3,
                    borderRadius: 2,
                    bgcolor: tokens.border,
                    transition: 'background-color 120ms ease'
                  }}
                />
              </Box>

              <Box
                sx={{
                  flex: 1,
                  minHeight: 140,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1.08fr 0.92fr' },
                  gap: 1.25,
                  overflow: 'hidden'
                }}
              >
                <PacketDetailsTree
                  selectedPacketNo={selectedPacketNo}
                  dissection={dissection}
                  loading={dissectionLoading}
                  selectedNodeId={selectedDetailNode?.id ?? null}
                  onSelectNode={setSelectedDetailNode}
                  resolvedTheme={resolvedTheme}
                />

                <PacketBytesHexView
                  rawBytes={dissection?.ok ? dissection.rawBytes : []}
                  highlightPos={highlightPos}
                  highlightSize={highlightSize}
                  resolvedTheme={resolvedTheme}
                />
              </Box>
            </>
          )}
        </Box>
      )}
    </Stack>
  );
}
