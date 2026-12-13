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
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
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
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import { useI18n } from '../../renderer/i18n';
import type {
  ActiveConnectionRow,
  ConnectionHistoryRecord,
  ConnectionProtocol,
  ConnectionSnapshot
} from '../../shared/connectionTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

const TCP_STATES = [
  'ESTABLISHED',
  'LISTENING',
  'TIME_WAIT',
  'CLOSE_WAIT',
  'SYN_SENT',
  'FIN_WAIT_1',
  'FIN_WAIT_2'
] as const;

function formatEndpoint(address: string, port: number | null): string {
  const addr = address || '*';
  const portPart = port === null ? '*' : String(port);
  return addr.includes(':') && !addr.startsWith('[') ? `[${addr}]:${portPart}` : `${addr}:${portPart}`;
}

function stateChipColor(state: string): 'success' | 'info' | 'warning' | 'default' {
  switch (state) {
    case 'ESTABLISHED':
      return 'success';
    case 'LISTENING':
      return 'info';
    case 'TIME_WAIT':
    case 'CLOSE_WAIT':
    case 'FIN_WAIT_1':
    case 'FIN_WAIT_2':
    case 'SYN_SENT':
      return 'warning';
    default:
      return 'default';
  }
}

function formatShortTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export function ConnectionMonitorView() {
  const { t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [tab, setTab] = useState(0);
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot | null>(null);
  const [history, setHistory] = useState<ConnectionHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [livePolling, setLivePolling] = useState(true);
  const [banner, setBanner] = useState<{ severity: 'info' | 'error' | 'success'; text: string } | null>(
    null
  );

  // Filters
  const [protoFilter, setProtoFilter] = useState<'ALL' | ConnectionProtocol>('ALL');
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [hideLoopback, setHideLoopback] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const inFlightRef = useRef(false);

  const loadHistory = useCallback(async () => {
    if (!api) return;
    try {
      const items = await api.listConnectionHistory();
      setHistory(items);
    } catch {
      // Ignore transient history errors.
    }
  }, [api]);

  const pollSnapshot = useCallback(
    async (forceRefresh = false) => {
      if (!api || inFlightRef.current) return;
      inFlightRef.current = true;
      if (forceRefresh) setLoading(true);
      try {
        const snap = await api.getConnectionsSnapshot(forceRefresh);
        setSnapshot(snap);
        if (forceRefresh || snap.newCount > 0) {
          void loadHistory();
        }
      } catch (error) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', {
            reason: error instanceof Error ? error.message : String(error)
          })
        });
      } finally {
        inFlightRef.current = false;
        if (forceRefresh) setLoading(false);
      }
    },
    [api, loadHistory, t]
  );

  useEffect(() => {
    void pollSnapshot(true);
    void loadHistory();
  }, [pollSnapshot, loadHistory]);

  useEffect(() => {
    if (!api || !livePolling) return undefined;
    const timer = setInterval(() => {
      void pollSnapshot(false);
    }, 2500);
    return () => clearInterval(timer);
  }, [api, livePolling, pollSnapshot]);

  useEffect(() => {
    if (tab === 2) {
      void loadHistory();
    }
  }, [tab, loadHistory]);

  const handleClearHistory = useCallback(async () => {
    if (!api) return;
    try {
      await api.clearConnectionHistory();
      setHistory([]);
      setBanner({ severity: 'info', text: t('conn.history.cleared') });
    } catch (error) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', {
          reason: error instanceof Error ? error.message : String(error)
        })
      });
    }
  }, [api, t]);

  const handleFilterByProcess = useCallback((processName: string) => {
    setSearchQuery(processName);
    setTab(0);
  }, []);

  const filteredConnections = useMemo<ActiveConnectionRow[]>(() => {
    const rows = snapshot?.connections ?? [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (protoFilter !== 'ALL' && row.protocol !== protoFilter) return false;
      if (stateFilter !== 'ALL' && row.state !== stateFilter) return false;
      if (hideLoopback && row.isLoopback) return false;
      if (q) {
        const haystack =
          `${row.processName} ${row.pid} ${row.protocol} ${row.localAddress}:${row.localPort ?? ''} ${row.remoteAddress}:${row.remotePort ?? ''} ${row.state} ${row.service}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot, protoFilter, stateFilter, hideLoopback, searchQuery]);

  const filteredApps = useMemo(() => {
    const apps = snapshot?.byApplication ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (app) =>
        app.processName.toLowerCase().includes(q) ||
        app.pids.some((pid) => String(pid).includes(q))
    );
  }, [snapshot, searchQuery]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return history;
    return history.filter((item) =>
      `${item.processName} ${item.pid} ${item.remoteAddress}:${item.remotePort} ${item.service}`
        .toLowerCase()
        .includes(q)
    );
  }, [history, searchQuery]);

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
          <Typography variant="h6">{t('conn.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('conn.subtitle')}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.25} alignItems="center">
          <FormControlLabel
            sx={{ mr: 0 }}
            control={
              <Switch
                size="small"
                checked={livePolling}
                onChange={(_e, checked) => setLivePolling(checked)}
              />
            }
            label={<Typography variant="caption">{t('conn.livePolling')}</Typography>}
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={loading ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
            disabled={loading}
            onClick={() => void pollSnapshot(true)}
          >
            {t('conn.refresh')}
          </Button>
        </Stack>
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* KPIs & Filter Toolbar */}
      <Card>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack spacing={1.5}>
            {/* KPI Chips */}
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                variant="outlined"
                label={`${t('conn.kpi.total')}: ${snapshot?.totalCount ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                color="success"
                variant="outlined"
                label={`${t('conn.kpi.established')}: ${snapshot?.establishedCount ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                color="info"
                variant="outlined"
                label={`${t('conn.kpi.listening')}: ${snapshot?.listeningCount ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                color="secondary"
                variant="outlined"
                label={`${t('conn.kpi.udp')}: ${snapshot?.udpCount ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              <Chip
                size="small"
                variant="outlined"
                label={`${t('conn.kpi.apps')}: ${snapshot?.byApplication.length ?? 0}`}
                sx={{ fontFamily: MONO_FONT }}
              />
              {(snapshot?.newCount ?? 0) > 0 && (
                <Chip
                  size="small"
                  color="secondary"
                  label={`${t('conn.kpi.new')}: +${snapshot?.newCount ?? 0}`}
                  sx={{ fontFamily: MONO_FONT, fontWeight: 600 }}
                />
              )}
            </Stack>

            <Divider />

            {/* Filter Controls */}
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', md: 'center' }}
              flexWrap="wrap"
              useFlexGap
            >
              <Stack direction="row" spacing={0.75} alignItems="center">
                {(['ALL', 'TCP', 'UDP'] as const).map((proto) => (
                  <Chip
                    key={proto}
                    size="small"
                    clickable
                    color={protoFilter === proto ? 'primary' : 'default'}
                    variant={protoFilter === proto ? 'filled' : 'outlined'}
                    label={proto === 'ALL' ? t('conn.filter.all') : proto}
                    onClick={() => setProtoFilter(proto)}
                  />
                ))}
              </Stack>

              <FormControl size="small" sx={{ minWidth: 155 }}>
                <InputLabel id="conn-state-filter-label">{t('conn.filter.stateLabel')}</InputLabel>
                <Select
                  labelId="conn-state-filter-label"
                  value={stateFilter}
                  label={t('conn.filter.stateLabel')}
                  onChange={(e) => setStateFilter(e.target.value)}
                >
                  <MenuItem value="ALL">{t('conn.filter.allStates')}</MenuItem>
                  {TCP_STATES.map((st) => (
                    <MenuItem key={st} value={st} sx={{ fontFamily: MONO_FONT, fontSize: '0.8rem' }}>
                      {st}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControlLabel
                sx={{ mr: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={hideLoopback}
                    onChange={(_e, checked) => setHideLoopback(checked)}
                  />
                }
                label={<Typography variant="caption">{t('conn.filter.hideLoopback')}</Typography>}
              />

              <TextField
                size="small"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('conn.filter.searchPlaceholder')}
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
          <Tabs value={tab} onChange={(_e, next: number) => setTab(next)} variant="scrollable">
            <Tab label={t('conn.tab.active', { count: filteredConnections.length })} />
            <Tab label={t('conn.tab.apps', { count: filteredApps.length })} />
            <Tab label={t('conn.tab.history', { count: filteredHistory.length })} />
          </Tabs>
        </Box>

        <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
          {/* Tab 0: Active Connections */}
          {tab === 0 && (
            <TableContainer sx={{ maxHeight: 540 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                    <TableCell>{t('conn.col.process')}</TableCell>
                    <TableCell>{t('conn.col.pid')}</TableCell>
                    <TableCell>{t('conn.col.proto')}</TableCell>
                    <TableCell>{t('conn.col.local')}</TableCell>
                    <TableCell>{t('conn.col.remote')}</TableCell>
                    <TableCell>{t('conn.col.state')}</TableCell>
                    <TableCell>{t('conn.col.service')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredConnections.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('conn.empty.active')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredConnections.map((row, idx) => (
                      <TableRow
                        key={`${row.key}#${idx}`}
                        hover
                        sx={{
                          '& td': { py: 0.65, fontSize: '0.78rem' }
                        }}
                      >
                        <TableCell>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Chip
                              size="small"
                              clickable
                              variant="outlined"
                              label={row.processName}
                              onClick={() => setSearchQuery(row.processName)}
                              sx={{ height: 22, maxWidth: 210, fontWeight: 600 }}
                            />
                            {row.isNew && (
                              <Chip
                                size="small"
                                color="secondary"
                                label={t('conn.badge.new')}
                                sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700 }}
                              />
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT }}>{row.pid}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={row.protocol === 'TCP' ? 'primary' : 'secondary'}
                            label={row.protocol}
                            sx={{ height: 20, fontFamily: MONO_FONT, fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT }}>
                          {formatEndpoint(row.localAddress, row.localPort)}
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT }}>
                          {formatEndpoint(row.remoteAddress, row.remotePort)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={stateChipColor(row.state)}
                            label={row.state}
                            sx={{ height: 20, fontFamily: MONO_FONT, fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {row.service || '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* Tab 1: By Application */}
          {tab === 1 && (
            <TableContainer sx={{ maxHeight: 540 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                    <TableCell>{t('conn.apps.colApp')}</TableCell>
                    <TableCell>{t('conn.apps.colPids')}</TableCell>
                    <TableCell align="right">{t('conn.apps.colEstablished')}</TableCell>
                    <TableCell align="right">{t('conn.apps.colListening')}</TableCell>
                    <TableCell align="right">{t('conn.apps.colUdp')}</TableCell>
                    <TableCell align="right">{t('conn.apps.colRemoteHosts')}</TableCell>
                    <TableCell align="right">{t('conn.apps.colTotal')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredApps.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('conn.empty.apps')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredApps.map((app) => (
                      <TableRow
                        key={app.processName}
                        hover
                        onClick={() => handleFilterByProcess(app.processName)}
                        sx={{ cursor: 'pointer', '& td': { py: 0.75, fontSize: '0.8rem' } }}
                      >
                        <TableCell sx={{ fontWeight: 600 }}>{app.processName}</TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                          {app.pids.slice(0, 5).join(', ')}
                          {app.pids.length > 5 ? ` (+${app.pids.length - 5})` : ''}
                        </TableCell>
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
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {app.uniqueRemoteHosts}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT, fontWeight: 700 }}>
                          {app.totalSockets}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* Tab 2: Connection History */}
          {tab === 2 && (
            <Box>
              <Stack
                direction="row"
                justifyContent="flex-end"
                sx={{ px: 2, py: 1, borderBottom: 1, borderColor: 'divider' }}
              >
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<DeleteSweepOutlinedIcon fontSize="small" />}
                  disabled={history.length === 0}
                  onClick={() => void handleClearHistory()}
                >
                  {t('conn.history.clear')}
                </Button>
              </Stack>
              <TableContainer sx={{ maxHeight: 500 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell>{t('conn.history.colLastSeen')}</TableCell>
                      <TableCell>{t('conn.history.colProcess')}</TableCell>
                      <TableCell>{t('conn.history.colProto')}</TableCell>
                      <TableCell>{t('conn.history.colRemote')}</TableCell>
                      <TableCell>{t('conn.history.colService')}</TableCell>
                      <TableCell align="right">{t('conn.history.colHits')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredHistory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                          <Typography variant="body2" color="text.secondary">
                            {t('conn.empty.history')}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredHistory.map((item) => (
                        <TableRow key={item.id} hover sx={{ '& td': { py: 0.65, fontSize: '0.78rem' } }}>
                          <TableCell sx={{ fontFamily: MONO_FONT, whiteSpace: 'nowrap' }}>
                            {formatShortTime(item.lastSeenAt)}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" component="span" sx={{ fontWeight: 600 }}>
                              {item.processName}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ ml: 0.75, fontFamily: MONO_FONT }}
                            >
                              (PID {item.pid})
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              color="primary"
                              label={item.protocol}
                              sx={{ height: 20, fontFamily: MONO_FONT, fontSize: '0.7rem' }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontFamily: MONO_FONT }}>
                            {formatEndpoint(item.remoteAddress, item.remotePort)}
                          </TableCell>
                          <TableCell sx={{ fontFamily: MONO_FONT, color: 'text.secondary' }}>
                            {item.service || '—'}
                          </TableCell>
                          <TableCell align="right" sx={{ fontFamily: MONO_FONT, fontWeight: 600 }}>
                            {item.hitCount}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
