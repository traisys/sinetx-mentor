import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import RadarOutlinedIcon from '@mui/icons-material/RadarOutlined';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import HttpOutlinedIcon from '@mui/icons-material/HttpOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import NetworkCheckOutlinedIcon from '@mui/icons-material/NetworkCheckOutlined';
import { useI18n } from '../../renderer/i18n';
import type { CaptureEnvironmentStatus, CaptureStatusSnapshot } from '../../shared/captureTypes';
import type { ProcessNetworkSummary } from '../../shared/connectionTypes';
import type { SecurityAuditSummary } from '../../shared/securityTypes';
import { formatBytes } from '../../shared/format';
import type { DashboardTelemetrySnapshot } from '../../shared/networkTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { ThroughputChart, formatBitrate, type ThroughputPoint } from './ThroughputChart';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface DashboardViewProps {
  telemetry: DashboardTelemetrySnapshot | null;
  history: ThroughputPoint[];
  loading: boolean;
  pollingEnabled: boolean;
  onTogglePolling: (enabled: boolean) => void;
  onRefresh: () => void;
  captureEnv: CaptureEnvironmentStatus | null;
  captureStatus: CaptureStatusSnapshot;
  topApps: ProcessNetworkSummary[];
  securitySummary: SecurityAuditSummary | null;
  onOpenPacketAnalyzer: () => void;
  onOpenScanner: () => void;
  onOpenConnections: () => void;
  onOpenTopology: () => void;
  onOpenHttp: () => void;
  onOpenSecurity: () => void;
  onOpenDiagnostics: () => void;
  resolvedTheme: ResolvedTheme;
}

export function DashboardView({
  telemetry,
  history,
  loading,
  pollingEnabled,
  onTogglePolling,
  onRefresh,
  captureEnv,
  captureStatus,
  topApps,
  securitySummary,
  onOpenPacketAnalyzer,
  onOpenScanner,
  onOpenConnections,
  onOpenTopology,
  onOpenHttp,
  onOpenSecurity,
  onOpenDiagnostics,
  resolvedTheme
}: DashboardViewProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];

  const captureStateLabel =
    captureStatus.state === 'running'
      ? t('status.capture.running', {
          adapter: captureStatus.adapterLabel ?? captureStatus.interfaceId ?? ''
        })
      : t('status.capture.idle');

  return (
    <Stack spacing={2}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1.25}
      >
        <Box>
          <Typography variant="h6">{t('dash.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('dash.subtitle')}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.25} alignItems="center">
          <FormControlLabel
            sx={{ mr: 0 }}
            control={
              <Switch
                size="small"
                checked={pollingEnabled}
                onChange={(_e, checked) => onTogglePolling(checked)}
              />
            }
            label={<Typography variant="caption">{t('dash.livePolling')}</Typography>}
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={loading ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
            disabled={loading}
            onClick={onRefresh}
          >
            {t('dash.refresh')}
          </Button>
        </Stack>
      </Stack>

      {/* 4 KPI cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 1.75
        }}
      >
        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('dash.kpi.interfaces')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, my: 0.35 }}>
              {telemetry ? telemetry.activeInterfacesCount : '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {telemetry
                ? t('dash.kpi.interfacesSub', {
                    active: telemetry.activeInterfacesCount,
                    total: telemetry.totalInterfacesCount
                  })
                : '—'}
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('dash.kpi.throughput')}
            </Typography>
            <Stack direction="row" spacing={1.25} alignItems="baseline" sx={{ my: 0.35 }}>
              <Typography
                variant="h6"
                sx={{ fontWeight: 700, fontFamily: MONO_FONT, color: tokens.primaryText }}
              >
                ↓ {telemetry ? formatBitrate(telemetry.downloadBps) : '—'}
              </Typography>
              <Typography
                variant="body2"
                sx={{ fontWeight: 700, fontFamily: MONO_FONT, color: tokens.accentMagenta }}
              >
                ↑ {telemetry ? formatBitrate(telemetry.uploadBps) : '—'}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {telemetry
                ? t('dash.kpi.throughputSub', {
                    rx: formatBytes(telemetry.rxBytesTotal),
                    tx: formatBytes(telemetry.txBytesTotal)
                  })
                : '—'}
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('dash.kpi.tcp')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, my: 0.35 }}>
              {telemetry ? telemetry.tcpTotal : '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {telemetry
                ? t('dash.kpi.tcpSub', {
                    established: telemetry.tcpEstablished,
                    listening: telemetry.tcpListening
                  })
                : '—'}
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('dash.kpi.neighbors')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, my: 0.35 }}>
              {telemetry ? telemetry.arpDynamicCount : '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {t('dash.kpi.neighborsSub', {
                gateway: telemetry?.defaultGateway ?? '—'
              })}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Live Throughput Chart */}
      <Card>
        <CardContent>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            gap={1}
            sx={{ mb: 1 }}
          >
            <Typography variant="subtitle2">{t('dash.chart.title')}</Typography>
            {telemetry && (
              <Stack direction="row" spacing={1}>
                <Chip
                  size="small"
                  variant="outlined"
                  color={telemetry.errorsTotal > 0 ? 'warning' : 'default'}
                  label={t('dash.chart.errors', { count: telemetry.errorsTotal })}
                  sx={{ height: 22 }}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={t('dash.chart.discards', { count: telemetry.discardsTotal })}
                  sx={{ height: 22 }}
                />
              </Stack>
            )}
          </Stack>
          <Divider sx={{ mb: 1.5 }} />
          <ThroughputChart points={history} resolvedTheme={resolvedTheme} />
        </CardContent>
      </Card>

      {/* Network Interfaces Table */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('dash.interfaces.title')}
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                  <TableCell sx={{ pl: 0 }}>{t('dash.interfaces.colName')}</TableCell>
                  <TableCell>{t('dash.interfaces.colStatus')}</TableCell>
                  <TableCell>{t('dash.interfaces.colIp')}</TableCell>
                  <TableCell>{t('dash.interfaces.colMac')}</TableCell>
                  <TableCell>{t('dash.interfaces.colSpeed')}</TableCell>
                  <TableCell sx={{ pr: 0 }}>{t('dash.interfaces.colGateway')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(telemetry?.interfaces ?? []).map((iface) => (
                  <TableRow key={iface.name} sx={{ '& td': { py: 0.75 } }}>
                    <TableCell sx={{ pl: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {iface.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {iface.description}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={iface.status}
                        color={iface.status.toLowerCase() === 'up' ? 'success' : 'default'}
                        variant="outlined"
                        sx={{ height: 22 }}
                      />
                    </TableCell>
                    <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem' }}>
                      {iface.ipv4.length > 0 ? iface.ipv4.join(', ') : '—'}
                    </TableCell>
                    <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem' }}>
                      {iface.mac ?? '—'}
                    </TableCell>
                    <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem' }}>
                      {iface.linkSpeed ?? '—'}
                    </TableCell>
                    <TableCell sx={{ pr: 0, fontFamily: MONO_FONT, fontSize: '0.78rem' }}>
                      {iface.gateway ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>

      {/* Top Network Applications */}
      <Card>
        <CardContent>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={1}
            sx={{ mb: 1 }}
          >
            <Typography variant="subtitle2">{t('dash.topApps.title')}</Typography>
            <Button
              size="small"
              variant="text"
              endIcon={<CompareArrowsOutlinedIcon fontSize="small" />}
              onClick={onOpenConnections}
            >
              {t('dash.topApps.viewAll')}
            </Button>
          </Stack>
          <Divider sx={{ mb: 1 }} />
          {topApps.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              {t('dash.topApps.empty')}
            </Typography>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                    <TableCell sx={{ pl: 0 }}>{t('dash.topApps.colApp')}</TableCell>
                    <TableCell align="right">{t('dash.topApps.colEstablished')}</TableCell>
                    <TableCell align="right">{t('dash.topApps.colListening')}</TableCell>
                    <TableCell align="right">{t('dash.topApps.colUdp')}</TableCell>
                    <TableCell align="right" sx={{ pr: 0 }}>
                      {t('dash.topApps.colTotal')}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {topApps.slice(0, 6).map((app) => (
                    <TableRow
                      key={app.processName}
                      hover
                      onClick={onOpenConnections}
                      sx={{ cursor: 'pointer', '& td': { py: 0.65, fontSize: '0.78rem' } }}
                    >
                      <TableCell sx={{ pl: 0, fontWeight: 600 }}>{app.processName}</TableCell>
                      <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                        {app.tcpEstablished > 0 ? (
                          <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            label={app.tcpEstablished}
                            sx={{ height: 20, fontFamily: MONO_FONT }}
                          />
                        ) : (
                          '0'
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                        {app.tcpListening}
                      </TableCell>
                      <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                        {app.udpEndpoints}
                      </TableCell>
                      <TableCell align="right" sx={{ pr: 0, fontFamily: MONO_FONT, fontWeight: 700 }}>
                        {app.totalSockets}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Workspace Status & Quick Actions */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('dash.quick.title')}
          </Typography>
          <Divider sx={{ mb: 1.5 }} />
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            alignItems={{ xs: 'flex-start', md: 'center' }}
            justifyContent="space-between"
            spacing={1.5}
          >
            <Stack spacing={0.5}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {t('dash.quick.captureSummary', {
                  state: captureStateLabel,
                  count: captureStatus.totalCaptured.toLocaleString()
                })}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {captureEnv?.ready
                  ? `${t('status.engineReady')} · Npcap (${captureEnv.npcap.serviceStatus}) · TShark ${captureEnv.tshark.version ?? ''}`
                  : t('status.engineMissing')}
              </Typography>
              {securitySummary && (
                <Box sx={{ pt: 0.25 }}>
                  <Chip
                    size="small"
                    clickable
                    variant="outlined"
                    color={
                      securitySummary.score >= 80
                        ? 'success'
                        : securitySummary.score >= 50
                          ? 'warning'
                          : 'error'
                    }
                    label={t('dash.quick.securitySummary', {
                      score: securitySummary.score,
                      open: securitySummary.totalOpen
                    })}
                    onClick={onOpenSecurity}
                    sx={{ height: 22, fontFamily: MONO_FONT }}
                  />
                </Box>
              )}
            </Stack>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="contained"
                startIcon={<RadarOutlinedIcon />}
                onClick={onOpenPacketAnalyzer}
              >
                {t('dash.quick.openAnalyzer')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<TravelExploreOutlinedIcon />}
                onClick={onOpenScanner}
              >
                {t('dash.quick.openScanner')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<CompareArrowsOutlinedIcon />}
                onClick={onOpenConnections}
              >
                {t('dash.quick.openConnections')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AccountTreeOutlinedIcon />}
                onClick={onOpenTopology}
              >
                {t('dash.quick.openTopology')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<HttpOutlinedIcon />}
                onClick={onOpenHttp}
              >
                {t('dash.quick.openHttp')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<SecurityOutlinedIcon />}
                onClick={onOpenSecurity}
              >
                {t('dash.quick.openSecurity')}
              </Button>
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<NetworkCheckOutlinedIcon />}
                onClick={onOpenDiagnostics}
              >
                {t('dash.quick.openDiagnostics')}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
