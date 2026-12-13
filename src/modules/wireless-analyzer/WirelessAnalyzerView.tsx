import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import WifiFindOutlinedIcon from '@mui/icons-material/WifiFindOutlined';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import { useI18n } from '../../renderer/i18n';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import type {
  WifiBand,
  WifiChannelOccupancy,
  WifiSecurityLevel,
  WirelessScanSnapshot
} from '../../shared/wirelessTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

function securityChipColor(level: WifiSecurityLevel): 'success' | 'warning' | 'error' {
  if (level === 'secure') return 'success';
  if (level === 'legacy') return 'warning';
  return 'error';
}

function signalBarColor(percent: number): 'success' | 'info' | 'warning' | 'error' {
  if (percent >= 70) return 'success';
  if (percent >= 45) return 'info';
  if (percent >= 25) return 'warning';
  return 'error';
}

function ChannelBarChart({
  title,
  items,
  accentColor,
  emptyLabel,
  apLabel
}: {
  title: string;
  items: WifiChannelOccupancy[];
  accentColor: string;
  emptyLabel: string;
  apLabel: (count: number) => string;
}) {
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
        {title}
      </Typography>
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {emptyLabel}
        </Typography>
      ) : (
        <Stack direction="row" spacing={1} alignItems="flex-end" sx={{ height: 150, overflowX: 'auto', pb: 1 }}>
          {items.map((item) => {
            const pct = item.count === 0 ? 4 : Math.max(18, Math.round((item.count / maxCount) * 100));
            return (
              <Stack
                key={`${item.band}-${item.channel}`}
                alignItems="center"
                spacing={0.5}
                sx={{ minWidth: 38 }}
                title={item.ssids.length > 0 ? `${apLabel(item.count)}: ${item.ssids.join(', ')}` : apLabel(0)}
              >
                <Typography variant="caption" sx={{ fontFamily: MONO_FONT, fontSize: '0.7rem' }}>
                  {item.count}
                </Typography>
                <Box
                  sx={{
                    width: 24,
                    height: 92,
                    display: 'flex',
                    alignItems: 'flex-end',
                    bgcolor: 'action.hover',
                    borderRadius: 1,
                    overflow: 'hidden'
                  }}
                >
                  <Box
                    sx={{
                      width: '100%',
                      height: `${pct}%`,
                      bgcolor: item.count > 0 ? accentColor : 'divider',
                      opacity: item.count > 0 ? 0.85 : 0.35,
                      transition: 'height 0.2s ease'
                    }}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO_FONT, fontSize: '0.7rem' }}>
                  {item.channel}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

export interface WirelessAnalyzerViewProps {
  resolvedTheme: ResolvedTheme;
}

export function WirelessAnalyzerView({ resolvedTheme }: WirelessAnalyzerViewProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [snapshot, setSnapshot] = useState<WirelessScanSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [bandFilter, setBandFilter] = useState<'ALL' | WifiBand>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const runScan = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    setError(null);
    try {
      const snap = await api.scanWirelessNetworks();
      setSnapshot(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void runScan();
  }, [runScan]);

  const filteredNetworks = useMemo(() => {
    const list = snapshot?.networks ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((entry) => {
      if (bandFilter !== 'ALL' && entry.band !== bandFilter) return false;
      if (q) {
        const hay =
          `${entry.ssid} ${entry.bssid} ${entry.vendor} ${entry.band} ${entry.channel ?? ''} ${entry.authentication} ${entry.encryption} ${entry.radioType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot, bandFilter, searchQuery]);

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
          <Typography variant="h6">{t('wifi.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('wifi.subtitle')}
          </Typography>
        </Box>

        <Button
          size="small"
          variant="contained"
          startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <WifiFindOutlinedIcon />}
          disabled={loading}
          onClick={() => void runScan()}
        >
          {loading ? t('wifi.scanning') : t('wifi.scan')}
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {t('error.actionFailed', { reason: error })}
        </Alert>
      )}

      {/* Honest status banner when Wi-Fi is unavailable on host */}
      {snapshot && snapshot.status !== 'ready' && (
        <Alert severity={snapshot.status === 'error' ? 'error' : 'info'}>
          <AlertTitle>
            {snapshot.status === 'no_adapter'
              ? t('wifi.status.noAdapterTitle')
              : snapshot.status === 'service_stopped'
                ? t('wifi.status.serviceStoppedTitle')
                : snapshot.status === 'location_denied'
                  ? t('wifi.status.locationDeniedTitle')
                  : snapshot.statusMessage}
          </AlertTitle>
          {snapshot.status === 'no_adapter'
            ? t('wifi.status.noAdapterBody')
            : snapshot.status === 'service_stopped'
              ? t('wifi.status.serviceStoppedBody')
              : snapshot.status === 'location_denied'
                ? t('wifi.status.locationDeniedBody')
                : snapshot.statusMessage}
        </Alert>
      )}

      {/* Active Wi-Fi Adapters */}
      {snapshot && snapshot.interfaces.length > 0 && (
        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t('wifi.adapter.heading')}
            </Typography>
            <Divider sx={{ mb: 1.25 }} />
            <Stack spacing={1}>
              {snapshot.interfaces.map((iface) => {
                const connected =
                  iface.state.toLowerCase().includes('connected') ||
                  iface.state.toLowerCase().includes('подключено');
                return (
                  <Stack
                    key={`${iface.name}-${iface.mac}`}
                    direction={{ xs: 'column', md: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', md: 'center' }}
                    spacing={1}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {iface.name}
                        </Typography>
                        <Chip
                          size="small"
                          color={connected ? 'success' : 'default'}
                          variant="outlined"
                          label={connected ? t('wifi.adapter.connected') : iface.state || t('wifi.adapter.disconnected')}
                          sx={{ height: 20 }}
                        />
                        {iface.ssid && (
                          <Chip size="small" color="primary" label={iface.ssid} sx={{ height: 20 }} />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {iface.description}
                        {iface.mac ? ` · ${iface.mac}` : ''}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {iface.channel !== null && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${iface.band} · Ch ${iface.channel}`}
                          sx={{ fontFamily: MONO_FONT, height: 22 }}
                        />
                      )}
                      {iface.signalPercent !== null && (
                        <Chip
                          size="small"
                          color={signalBarColor(iface.signalPercent)}
                          variant="outlined"
                          label={`${iface.signalPercent}% (${iface.rssiDbm} dBm)`}
                          sx={{ fontFamily: MONO_FONT, height: 22 }}
                        />
                      )}
                      {(iface.receiveRateMbps !== null || iface.transmitRateMbps !== null) && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`Rx ${iface.receiveRateMbps ?? '—'} / Tx ${iface.transmitRateMbps ?? '—'} Mbps`}
                          sx={{ fontFamily: MONO_FONT, height: 22 }}
                        />
                      )}
                    </Stack>
                  </Stack>
                );
              })}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* KPIs & Filters */}
      <Card>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack spacing={1.25}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                variant="outlined"
                label={`${t('wifi.kpi.networks')}: ${snapshot?.totalNetworks ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={`${t('wifi.kpi.bssids')}: ${snapshot?.totalBssids ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                variant="outlined"
                color={(snapshot?.openNetworkCount ?? 0) > 0 ? 'error' : 'success'}
                label={`${t('wifi.kpi.open')}: ${snapshot?.openNetworkCount ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
            </Stack>

            <Divider />

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', md: 'center' }}
            >
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {(['ALL', '2.4 GHz', '5 GHz', '6 GHz'] as const).map((band) => (
                  <Chip
                    key={band}
                    size="small"
                    clickable
                    color={bandFilter === band ? 'primary' : 'default'}
                    variant={bandFilter === band ? 'filled' : 'outlined'}
                    label={band === 'ALL' ? t('wifi.filter.allBands') : band}
                    onClick={() => setBandFilter(band)}
                  />
                ))}
              </Stack>

              <TextField
                size="small"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('wifi.filter.searchPlaceholder')}
                sx={{ flex: 1, minWidth: 220 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setSearchQuery('')}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null
                }}
              />
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Tabs Card */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={tab} onChange={(_e, next: number) => setTab(next)}>
            <Tab label={t('wifi.tab.networks', { count: filteredNetworks.length })} />
            <Tab label={t('wifi.tab.channels')} />
          </Tabs>
        </Box>

        <CardContent sx={{ p: tab === 0 ? 0 : 2, '&:last-child': { pb: tab === 0 ? 0 : 2 } }}>
          {tab === 0 ? (
            <TableContainer sx={{ maxHeight: 520 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                    <TableCell>{t('wifi.col.ssid')}</TableCell>
                    <TableCell>{t('wifi.col.bssid')}</TableCell>
                    <TableCell>{t('wifi.col.vendor')}</TableCell>
                    <TableCell>{t('wifi.col.signal')}</TableCell>
                    <TableCell>{t('wifi.col.band')}</TableCell>
                    <TableCell align="right">{t('wifi.col.channel')}</TableCell>
                    <TableCell>{t('wifi.col.radio')}</TableCell>
                    <TableCell>{t('wifi.col.security')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredNetworks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('wifi.empty.networks')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredNetworks.map((net, idx) => (
                      <TableRow key={`${net.bssid}-${idx}`} hover sx={{ '& td': { py: 0.7, fontSize: '0.78rem' } }}>
                        <TableCell>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 600,
                                fontStyle: net.isHidden ? 'italic' : 'normal',
                                color: net.isHidden ? 'text.secondary' : 'text.primary'
                              }}
                            >
                              {net.isHidden ? t('wifi.hiddenSsid') : net.ssid}
                            </Typography>
                            {net.connected && (
                              <Chip
                                size="small"
                                color="success"
                                label={t('wifi.connectedBadge')}
                                sx={{ height: 18, fontSize: '0.68rem' }}
                              />
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT }}>{net.bssid}</TableCell>
                        <TableCell>{net.vendor || '—'}</TableCell>
                        <TableCell sx={{ minWidth: 145 }}>
                          <Stack spacing={0.35}>
                            <Typography variant="caption" sx={{ fontFamily: MONO_FONT }}>
                              {net.signalPercent}% ({net.rssiDbm} dBm)
                            </Typography>
                            <LinearProgress
                              variant="determinate"
                              value={net.signalPercent}
                              color={signalBarColor(net.signalPercent)}
                              sx={{ height: 5, borderRadius: 1 }}
                            />
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={net.band === '5 GHz' ? 'secondary' : 'primary'}
                            label={net.band}
                            sx={{ height: 20, fontFamily: MONO_FONT, fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {net.channel ?? '—'}
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {net.radioType}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={securityChipColor(net.securityLevel)}
                            label={`${net.authentication} / ${net.encryption}`}
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Stack spacing={3}>
              <ChannelBarChart
                title={t('wifi.channels.band24')}
                items={snapshot?.channelOccupancy24 ?? []}
                accentColor={tokens.primary}
                emptyLabel={t('wifi.empty.networks')}
                apLabel={(count) => t('wifi.channels.aps', { count })}
              />
              <Divider />
              <ChannelBarChart
                title={t('wifi.channels.band5')}
                items={snapshot?.channelOccupancy5 ?? []}
                accentColor={tokens.accentMagenta}
                emptyLabel={t('wifi.channels.empty5')}
                apLabel={(count) => t('wifi.channels.aps', { count })}
              />
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
