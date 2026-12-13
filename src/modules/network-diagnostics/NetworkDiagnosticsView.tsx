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
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import { useI18n } from '../../renderer/i18n';
import type {
  ArpTableEntry,
  DnsLookupResult,
  IpConfigInterface,
  PingSample,
  PortCheckResult,
  RouteTableEntry,
  TracerouteHop
} from '../../shared/networkTypes';
import type { ResolvedTheme } from '../../shared/types';
import { LatencySparkline } from './LatencySparkline';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface NetworkDiagnosticsViewProps {
  defaultGateway?: string | null;
  resolvedTheme: ResolvedTheme;
}

type ToolTab = 'ping' | 'traceroute' | 'dns' | 'ports' | 'ipconfig' | 'tables';

const PORT_PRESETS = [
  { label: 'Web', spec: '80, 443, 8080, 8443' },
  { label: 'Admin', spec: '22, 135, 445, 3389, 5985' },
  { label: 'Databases', spec: '1433, 3306, 5432, 6379, 27017' },
  { label: 'DNS / Mail', spec: '25, 53, 110, 143, 587, 993' },
  { label: 'Ollama', spec: '11434' }
];

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function NetworkDiagnosticsView({
  defaultGateway,
  resolvedTheme
}: NetworkDiagnosticsViewProps) {
  const { t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;
  const [tab, setTab] = useState<ToolTab>('ping');

  // Ping state
  const [pingHost, setPingHost] = useState(defaultGateway || '1.1.1.1');
  const [pingContinuous, setPingContinuous] = useState(false);
  const [pingCount, setPingCount] = useState(4);
  const [pingRunning, setPingRunning] = useState(false);
  const [pingSamples, setPingSamples] = useState<PingSample[]>([]);
  const [pingError, setPingError] = useState<string | null>(null);
  const pingSessionRef = useRef<string | null>(null);

  // Traceroute state
  const [traceHost, setTraceHost] = useState('1.1.1.1');
  const [traceMaxHops, setTraceMaxHops] = useState(20);
  const [traceResolve, setTraceResolve] = useState(false);
  const [traceRunning, setTraceRunning] = useState(false);
  const [traceHops, setTraceHops] = useState<TracerouteHop[]>([]);
  const [traceError, setTraceError] = useState<string | null>(null);
  const traceSessionRef = useRef<string | null>(null);

  // DNS Lookup state
  const [dnsQuery, setDnsQuery] = useState('cloudflare.com');
  const [dnsLoading, setDnsLoading] = useState(false);
  const [dnsResult, setDnsResult] = useState<DnsLookupResult | null>(null);

  // TCP Port Check state
  const [portHost, setPortHost] = useState(defaultGateway || '127.0.0.1');
  const [portsSpec, setPortsSpec] = useState('22, 80, 443, 445, 3389');
  const [portLoading, setPortLoading] = useState(false);
  const [portResult, setPortResult] = useState<PortCheckResult | null>(null);

  // IP Config state
  const [ipConfigs, setIpConfigs] = useState<IpConfigInterface[]>([]);
  const [ipLoading, setIpLoading] = useState(false);

  // ARP & Routing Tables state
  const [arpEntries, setArpEntries] = useState<ArpTableEntry[]>([]);
  const [routes, setRoutes] = useState<RouteTableEntry[]>([]);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [tablesFilter, setTablesFilter] = useState('');

  // Subscribe to streaming Ping & Traceroute IPC events
  useEffect(() => {
    if (!api) return undefined;
    const unsubPing = api.onPingEvent((event) => {
      if (pingSessionRef.current && event.sessionId !== pingSessionRef.current) return;
      if (event.kind === 'sample' && event.sample) {
        setPingSamples((prev) => prev.concat(event.sample!).slice(-300));
      } else if (event.kind === 'error') {
        setPingError(event.error ?? 'Ping failed.');
        setPingRunning(false);
      } else if (event.kind === 'done') {
        setPingRunning(false);
      }
    });

    const unsubTrace = api.onTracerouteEvent((event) => {
      if (traceSessionRef.current && event.sessionId !== traceSessionRef.current) return;
      if (event.kind === 'hop' && event.hop) {
        setTraceHops((prev) => prev.concat(event.hop!));
      } else if (event.kind === 'error') {
        setTraceError(event.error ?? 'Traceroute failed.');
        setTraceRunning(false);
      } else if (event.kind === 'done') {
        setTraceRunning(false);
      }
    });

    return () => {
      unsubPing();
      unsubTrace();
    };
  }, [api]);

  const loadIpConfig = useCallback(async () => {
    if (!api) return;
    setIpLoading(true);
    try {
      setIpConfigs(await api.getIpConfiguration());
    } finally {
      setIpLoading(false);
    }
  }, [api]);

  const loadTables = useCallback(async () => {
    if (!api) return;
    setTablesLoading(true);
    try {
      const [arp, routeList] = await Promise.all([api.getArpTable(), api.getRoutingTable()]);
      setArpEntries(arp);
      setRoutes(routeList);
    } finally {
      setTablesLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (tab === 'ipconfig' && ipConfigs.length === 0 && !ipLoading) {
      void loadIpConfig();
    } else if (tab === 'tables' && arpEntries.length === 0 && routes.length === 0 && !tablesLoading) {
      void loadTables();
    }
  }, [tab, ipConfigs.length, ipLoading, loadIpConfig, arpEntries.length, routes.length, tablesLoading, loadTables]);

  const handleStartPing = async () => {
    if (!api) return;
    setPingError(null);
    setPingSamples([]);
    setPingRunning(true);
    try {
      const started = await api.startPing({
        host: pingHost,
        continuous: pingContinuous,
        count: pingCount
      });
      pingSessionRef.current = started.sessionId;
    } catch (error) {
      setPingError(describe(error));
      setPingRunning(false);
    }
  };

  const handleStopPing = async () => {
    if (!api) return;
    await api.stopPing();
    setPingRunning(false);
  };

  const handleStartTrace = async () => {
    if (!api) return;
    setTraceError(null);
    setTraceHops([]);
    setTraceRunning(true);
    try {
      const started = await api.startTraceroute({
        host: traceHost,
        maxHops: traceMaxHops,
        resolveHostnames: traceResolve
      });
      traceSessionRef.current = started.sessionId;
    } catch (error) {
      setTraceError(describe(error));
      setTraceRunning(false);
    }
  };

  const handleStopTrace = async () => {
    if (!api) return;
    await api.stopTraceroute();
    setTraceRunning(false);
  };

  const handleRunDns = async () => {
    if (!api) return;
    setDnsLoading(true);
    try {
      setDnsResult(await api.runDnsLookup(dnsQuery));
    } catch (error) {
      setDnsResult({
        ok: false,
        query: dnsQuery,
        mode: 'forward',
        durationMs: 0,
        records: [],
        error: describe(error)
      });
    } finally {
      setDnsLoading(false);
    }
  };

  const handleRunPorts = async () => {
    if (!api) return;
    setPortLoading(true);
    try {
      setPortResult(await api.runPortCheck({ host: portHost, portsSpec }));
    } catch (error) {
      setPortResult({
        ok: false,
        host: portHost,
        durationMs: 0,
        results: [],
        error: describe(error)
      });
    } finally {
      setPortLoading(false);
    }
  };

  const pingStats = useMemo(() => {
    const sent = pingSamples.length;
    const replies = pingSamples.filter((s) => s.status === 'reply' && s.rttMs !== null);
    const received = replies.length;
    const lossPct = sent > 0 ? Math.round(((sent - received) / sent) * 100) : 0;
    const rtts = replies.map((r) => r.rttMs as number);
    const min = rtts.length > 0 ? Math.min(...rtts) : 0;
    const max = rtts.length > 0 ? Math.max(...rtts) : 0;
    const avg = rtts.length > 0 ? Math.round((rtts.reduce((a, b) => a + b, 0) / rtts.length) * 10) / 10 : 0;
    return { sent, received, lossPct, min, avg, max };
  }, [pingSamples]);

  const filteredArp = useMemo(() => {
    const q = tablesFilter.trim().toLowerCase();
    if (!q) return arpEntries;
    return arpEntries.filter(
      (e) =>
        e.ipAddress.toLowerCase().includes(q) ||
        e.macAddress.toLowerCase().includes(q) ||
        e.interfaceIp.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q)
    );
  }, [arpEntries, tablesFilter]);

  const filteredRoutes = useMemo(() => {
    const q = tablesFilter.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(
      (r) =>
        r.destinationPrefix.toLowerCase().includes(q) ||
        r.nextHop.toLowerCase().includes(q) ||
        r.interfaceAlias.toLowerCase().includes(q) ||
        r.addressFamily.toLowerCase().includes(q)
    );
  }, [routes, tablesFilter]);

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h6">{t('netdiag.title')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('netdiag.subtitle')}
        </Typography>
      </Box>

      <Card>
        <Tabs
          value={tab}
          onChange={(_e, next: ToolTab) => setTab(next)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tab value="ping" label={t('netdiag.tab.ping')} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="traceroute" label={t('netdiag.tab.traceroute')} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="dns" label={t('netdiag.tab.dns')} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="ports" label={t('netdiag.tab.ports')} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="ipconfig" label={t('netdiag.tab.ipconfig')} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="tables" label={t('netdiag.tab.tables')} sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        <CardContent>
          {/* TAB 1: PING & CONTINUOUS PING */}
          {tab === 'ping' && (
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ md: 'center' }}>
                <TextField
                  size="small"
                  label={t('netdiag.hostLabel')}
                  placeholder={t('netdiag.hostPlaceholder')}
                  value={pingHost}
                  disabled={pingRunning}
                  onChange={(e) => setPingHost(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !pingRunning) void handleStartPing();
                  }}
                  sx={{ flex: 1 }}
                />
                {!pingContinuous && (
                  <TextField
                    size="small"
                    type="number"
                    label={t('netdiag.ping.count')}
                    value={pingCount}
                    disabled={pingRunning}
                    onChange={(e) => setPingCount(Math.max(1, Math.min(20, Number(e.target.value) || 4)))}
                    sx={{ width: 100 }}
                  />
                )}
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={pingContinuous}
                      disabled={pingRunning}
                      onChange={(_e, checked) => setPingContinuous(checked)}
                    />
                  }
                  label={<Typography variant="caption">{t('netdiag.ping.continuous')}</Typography>}
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<PlayArrowIcon />}
                    disabled={pingRunning || !pingHost.trim()}
                    onClick={() => void handleStartPing()}
                  >
                    {t('netdiag.start')}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    startIcon={<StopIcon />}
                    disabled={!pingRunning}
                    onClick={() => void handleStopPing()}
                  >
                    {t('netdiag.stop')}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DeleteSweepOutlinedIcon />}
                    disabled={pingSamples.length === 0}
                    onClick={() => setPingSamples([])}
                  >
                    {t('netdiag.clear')}
                  </Button>
                </Stack>
              </Stack>

              {pingError && (
                <Alert severity="error" variant="outlined" onClose={() => setPingError(null)}>
                  {pingError}
                </Alert>
              )}

              {pingSamples.length > 0 && (
                <>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Chip size="small" variant="outlined" label={t('netdiag.ping.sent', { n: pingStats.sent })} />
                    <Chip
                      size="small"
                      variant="outlined"
                      color="success"
                      label={t('netdiag.ping.received', { n: pingStats.received })}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      color={pingStats.lossPct > 0 ? 'error' : 'default'}
                      label={t('netdiag.ping.loss', { pct: pingStats.lossPct })}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      color="primary"
                      label={t('netdiag.ping.rttSummary', {
                        min: pingStats.min,
                        avg: pingStats.avg,
                        max: pingStats.max
                      })}
                    />
                  </Stack>

                  <Box sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 0.75, display: 'block' }}>
                      {t('netdiag.ping.chartTitle')}
                    </Typography>
                    <LatencySparkline samples={pingSamples} resolvedTheme={resolvedTheme} />
                  </Box>

                  <Box sx={{ maxHeight: 280, overflowY: 'auto' }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                          <TableCell sx={{ pl: 0 }}>{t('netdiag.ping.colSeq')}</TableCell>
                          <TableCell>{t('netdiag.ping.colIp')}</TableCell>
                          <TableCell>{t('netdiag.ping.colStatus')}</TableCell>
                          <TableCell align="right">{t('netdiag.ping.colRtt')}</TableCell>
                          <TableCell align="right">{t('netdiag.ping.colTtl')}</TableCell>
                          <TableCell align="right" sx={{ pr: 0 }}>{t('netdiag.ping.colBytes')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {pingSamples
                          .slice()
                          .reverse()
                          .map((sample) => (
                            <TableRow key={sample.seq} sx={{ '& td': { py: 0.5, fontFamily: MONO_FONT, fontSize: '0.78rem' } }}>
                              <TableCell sx={{ pl: 0 }}>{sample.seq}</TableCell>
                              <TableCell>{sample.ip ?? sample.host}</TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  label={
                                    sample.status === 'reply'
                                      ? t('netdiag.ping.reply')
                                      : sample.status === 'timeout'
                                        ? t('netdiag.ping.timeout')
                                        : t('netdiag.ping.unreachable')
                                  }
                                  color={sample.status === 'reply' ? 'success' : 'error'}
                                  variant="outlined"
                                  sx={{ height: 20, fontSize: '0.7rem' }}
                                />
                              </TableCell>
                              <TableCell align="right">
                                {sample.rttMs !== null ? `${sample.rttMs} ms` : '—'}
                              </TableCell>
                              <TableCell align="right">{sample.ttl ?? '—'}</TableCell>
                              <TableCell align="right" sx={{ pr: 0 }}>{sample.bytes ?? '—'}</TableCell>
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </Box>
                </>
              )}

              {pingSamples.length === 0 && !pingRunning && (
                <Typography variant="body2" color="text.secondary">
                  {t('netdiag.ping.empty')}
                </Typography>
              )}
            </Stack>
          )}

          {/* TAB 2: TRACEROUTE */}
          {tab === 'traceroute' && (
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ md: 'center' }}>
                <TextField
                  size="small"
                  label={t('netdiag.hostLabel')}
                  placeholder={t('netdiag.hostPlaceholder')}
                  value={traceHost}
                  disabled={traceRunning}
                  onChange={(e) => setTraceHost(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !traceRunning) void handleStartTrace();
                  }}
                  sx={{ flex: 1 }}
                />
                <TextField
                  size="small"
                  type="number"
                  label={t('netdiag.trace.maxHops')}
                  value={traceMaxHops}
                  disabled={traceRunning}
                  onChange={(e) => setTraceMaxHops(Math.max(1, Math.min(30, Number(e.target.value) || 20)))}
                  sx={{ width: 110 }}
                />
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={traceResolve}
                      disabled={traceRunning}
                      onChange={(_e, checked) => setTraceResolve(checked)}
                    />
                  }
                  label={<Typography variant="caption">{t('netdiag.trace.resolve')}</Typography>}
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={traceRunning ? <CircularProgress size={14} color="inherit" /> : <PlayArrowIcon />}
                    disabled={traceRunning || !traceHost.trim()}
                    onClick={() => void handleStartTrace()}
                  >
                    {t('netdiag.start')}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    startIcon={<StopIcon />}
                    disabled={!traceRunning}
                    onClick={() => void handleStopTrace()}
                  >
                    {t('netdiag.stop')}
                  </Button>
                </Stack>
              </Stack>

              {traceError && (
                <Alert severity="error" variant="outlined" onClose={() => setTraceError(null)}>
                  {traceError}
                </Alert>
              )}

              {traceHops.length > 0 ? (
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell sx={{ pl: 0 }}>{t('netdiag.trace.colHop')}</TableCell>
                      <TableCell align="right">RTT 1</TableCell>
                      <TableCell align="right">RTT 2</TableCell>
                      <TableCell align="right">RTT 3</TableCell>
                      <TableCell sx={{ pr: 0 }}>{t('netdiag.trace.colAddress')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {traceHops.map((hop) => (
                      <TableRow key={hop.hop} sx={{ '& td': { py: 0.55, fontFamily: MONO_FONT, fontSize: '0.78rem' } }}>
                        <TableCell sx={{ pl: 0, fontWeight: 700 }}>{hop.hop}</TableCell>
                        <TableCell align="right">{hop.rtt1Ms !== null ? `${hop.rtt1Ms} ms` : '*'}</TableCell>
                        <TableCell align="right">{hop.rtt2Ms !== null ? `${hop.rtt2Ms} ms` : '*'}</TableCell>
                        <TableCell align="right">{hop.rtt3Ms !== null ? `${hop.rtt3Ms} ms` : '*'}</TableCell>
                        <TableCell sx={{ pr: 0, color: hop.timedOut ? 'text.secondary' : 'text.primary' }}>
                          {hop.address}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                !traceRunning && (
                  <Typography variant="body2" color="text.secondary">
                    {t('netdiag.trace.empty')}
                  </Typography>
                )
              )}
            </Stack>
          )}

          {/* TAB 3: DNS LOOKUP & REVERSE DNS */}
          {tab === 'dns' && (
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('netdiag.hostLabel')}
                  placeholder={t('netdiag.dns.placeholder')}
                  value={dnsQuery}
                  onChange={(e) => setDnsQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !dnsLoading) void handleRunDns();
                  }}
                />
                <Button
                  size="small"
                  variant="contained"
                  startIcon={dnsLoading ? <CircularProgress size={14} color="inherit" /> : <PlayArrowIcon />}
                  disabled={dnsLoading || !dnsQuery.trim()}
                  onClick={() => void handleRunDns()}
                  sx={{ flexShrink: 0 }}
                >
                  {t('netdiag.run')}
                </Button>
              </Stack>

              {dnsResult && !dnsResult.ok && (
                <Alert severity="error" variant="outlined">
                  {dnsResult.error}
                </Alert>
              )}

              {dnsResult && dnsResult.ok ? (
                <>
                  <Stack direction="row" spacing={1}>
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={
                        dnsResult.mode === 'reverse'
                          ? t('netdiag.dns.modeReverse')
                          : t('netdiag.dns.modeForward')
                      }
                    />
                    <Chip size="small" variant="outlined" label={`${dnsResult.durationMs} ms`} />
                  </Stack>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                        <TableCell sx={{ pl: 0, width: 90 }}>{t('netdiag.dns.colType')}</TableCell>
                        <TableCell sx={{ width: 90 }}>{t('netdiag.dns.colPriority')}</TableCell>
                        <TableCell sx={{ pr: 0 }}>{t('netdiag.dns.colValue')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {dnsResult.records.map((rec, idx) => (
                        <TableRow key={`${rec.type}-${idx}`} sx={{ '& td': { py: 0.55, fontFamily: MONO_FONT, fontSize: '0.78rem' } }}>
                          <TableCell sx={{ pl: 0 }}>
                            <Chip size="small" label={rec.type} color="secondary" variant="outlined" sx={{ height: 20 }} />
                          </TableCell>
                          <TableCell>{rec.priority ?? '—'}</TableCell>
                          <TableCell sx={{ pr: 0, wordBreak: 'break-all' }}>{rec.value}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              ) : (
                !dnsResult && (
                  <Typography variant="body2" color="text.secondary">
                    {t('netdiag.dns.empty')}
                  </Typography>
                )
              )}
            </Stack>
          )}

          {/* TAB 4: TCP PORT CHECK */}
          {tab === 'ports' && (
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25}>
                <TextField
                  size="small"
                  label={t('netdiag.hostLabel')}
                  value={portHost}
                  onChange={(e) => setPortHost(e.target.value)}
                  sx={{ minWidth: 220 }}
                />
                <TextField
                  size="small"
                  fullWidth
                  label={t('netdiag.ports.portsLabel')}
                  placeholder={t('netdiag.ports.portsPlaceholder')}
                  value={portsSpec}
                  onChange={(e) => setPortsSpec(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !portLoading) void handleRunPorts();
                  }}
                />
                <Button
                  size="small"
                  variant="contained"
                  startIcon={portLoading ? <CircularProgress size={14} color="inherit" /> : <PlayArrowIcon />}
                  disabled={portLoading || !portHost.trim() || !portsSpec.trim()}
                  onClick={() => void handleRunPorts()}
                  sx={{ flexShrink: 0 }}
                >
                  {t('netdiag.run')}
                </Button>
              </Stack>

              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {PORT_PRESETS.map((preset) => (
                  <Chip
                    key={preset.label}
                    size="small"
                    variant="outlined"
                    clickable
                    label={`${preset.label}: ${preset.spec}`}
                    onClick={() => setPortsSpec(preset.spec)}
                    sx={{ height: 22, fontSize: '0.72rem' }}
                  />
                ))}
              </Stack>

              {portResult && !portResult.ok && (
                <Alert severity="error" variant="outlined">
                  {portResult.error}
                </Alert>
              )}

              {portResult && portResult.ok ? (
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell sx={{ pl: 0 }}>{t('netdiag.ports.colPort')}</TableCell>
                      <TableCell>{t('netdiag.ports.colService')}</TableCell>
                      <TableCell>{t('netdiag.ports.colStatus')}</TableCell>
                      <TableCell align="right" sx={{ pr: 0 }}>{t('netdiag.ports.colLatency')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {portResult.results.map((item) => (
                      <TableRow key={item.port} sx={{ '& td': { py: 0.55, fontFamily: MONO_FONT, fontSize: '0.78rem' } }}>
                        <TableCell sx={{ pl: 0, fontWeight: 700 }}>{item.port}</TableCell>
                        <TableCell>{item.service}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={
                              item.status === 'open'
                                ? t('netdiag.ports.open')
                                : item.status === 'closed'
                                  ? t('netdiag.ports.closed')
                                  : t('netdiag.ports.timeout')
                            }
                            color={
                              item.status === 'open'
                                ? 'success'
                                : item.status === 'timeout'
                                  ? 'warning'
                                  : 'default'
                            }
                            variant="outlined"
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ pr: 0 }}>{item.latencyMs} ms</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                !portResult && (
                  <Typography variant="body2" color="text.secondary">
                    {t('netdiag.ports.empty')}
                  </Typography>
                )
              )}
            </Stack>
          )}

          {/* TAB 5: IP CONFIGURATION */}
          {tab === 'ipconfig' && (
            <Stack spacing={1.5}>
              <Stack direction="row" justifyContent="flex-end">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={ipLoading ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
                  disabled={ipLoading}
                  onClick={() => void loadIpConfig()}
                >
                  {t('netdiag.refresh')}
                </Button>
              </Stack>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
                {ipConfigs.map((cfg) => (
                  <Box
                    key={cfg.name}
                    sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {cfg.name}
                      </Typography>
                      <Stack direction="row" spacing={0.5}>
                        {cfg.dhcpEnabled !== null && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`${t('netdiag.ip.dhcp')}: ${cfg.dhcpEnabled ? t('netdiag.ip.enabled') : t('netdiag.ip.disabled')}`}
                            sx={{ height: 20, fontSize: '0.68rem' }}
                          />
                        )}
                        <Chip
                          size="small"
                          label={cfg.status}
                          color={cfg.status.toLowerCase() === 'up' ? 'success' : 'default'}
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.68rem' }}
                        />
                      </Stack>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                      {cfg.description}
                      {cfg.linkSpeed ? ` · ${cfg.linkSpeed}` : ''}
                    </Typography>
                    <Divider sx={{ mb: 1 }} />
                    <Stack spacing={0.4} sx={{ fontFamily: MONO_FONT, fontSize: '0.76rem' }}>
                      <Box>MAC: {cfg.mac ?? '—'}</Box>
                      <Box>IPv4: {cfg.ipv4.length > 0 ? cfg.ipv4.join(', ') : '—'}</Box>
                      <Box>IPv6: {cfg.ipv6.length > 0 ? cfg.ipv6.slice(0, 2).join(', ') : '—'}</Box>
                      <Box>
                        {t('netdiag.ip.gateway')}:{' '}
                        {cfg.defaultGateway.length > 0 ? cfg.defaultGateway.join(', ') : '—'}
                      </Box>
                      <Box>
                        {t('netdiag.ip.dns')}:{' '}
                        {cfg.dnsServers.length > 0 ? cfg.dnsServers.join(', ') : '—'}
                      </Box>
                    </Stack>
                  </Box>
                ))}
              </Box>
            </Stack>
          )}

          {/* TAB 6: ARP TABLE & ROUTING TABLE */}
          {tab === 'tables' && (
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} justifyContent="space-between">
                <TextField
                  size="small"
                  placeholder={t('netdiag.tables.filterPlaceholder')}
                  value={tablesFilter}
                  onChange={(e) => setTablesFilter(e.target.value)}
                  sx={{ flex: 1, maxWidth: 400 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={tablesLoading ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
                  disabled={tablesLoading}
                  onClick={() => void loadTables()}
                >
                  {t('netdiag.refresh')}
                </Button>
              </Stack>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                  {t('netdiag.tables.arpTitle', { count: filteredArp.length })}
                </Typography>
                <Box sx={{ maxHeight: 220, overflowY: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                        <TableCell sx={{ pl: 0 }}>{t('netdiag.tables.colInterface')}</TableCell>
                        <TableCell>{t('netdiag.tables.colIp')}</TableCell>
                        <TableCell>{t('netdiag.tables.colMac')}</TableCell>
                        <TableCell sx={{ pr: 0 }}>{t('netdiag.tables.colType')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredArp.map((row, idx) => (
                        <TableRow key={`${row.interfaceIp}-${row.ipAddress}-${idx}`} sx={{ '& td': { py: 0.45, fontFamily: MONO_FONT, fontSize: '0.76rem' } }}>
                          <TableCell sx={{ pl: 0 }}>{row.interfaceIp}</TableCell>
                          <TableCell>{row.ipAddress}</TableCell>
                          <TableCell>{row.macAddress}</TableCell>
                          <TableCell sx={{ pr: 0 }}>
                            <Chip
                              size="small"
                              label={row.type}
                              color={row.type === 'Dynamic' ? 'primary' : 'default'}
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.68rem' }}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                  {t('netdiag.tables.routesTitle', { count: filteredRoutes.length })}
                </Typography>
                <Box sx={{ maxHeight: 260, overflowY: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                        <TableCell sx={{ pl: 0 }}>{t('netdiag.tables.colFamily')}</TableCell>
                        <TableCell>{t('netdiag.tables.colDest')}</TableCell>
                        <TableCell>{t('netdiag.tables.colNextHop')}</TableCell>
                        <TableCell>{t('netdiag.tables.colInterface')}</TableCell>
                        <TableCell align="right" sx={{ pr: 0 }}>{t('netdiag.tables.colMetric')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredRoutes.slice(0, 120).map((route, idx) => (
                        <TableRow key={`${route.destinationPrefix}-${route.nextHop}-${idx}`} sx={{ '& td': { py: 0.45, fontFamily: MONO_FONT, fontSize: '0.76rem' } }}>
                          <TableCell sx={{ pl: 0 }}>{route.addressFamily}</TableCell>
                          <TableCell>{route.destinationPrefix}</TableCell>
                          <TableCell>{route.nextHop}</TableCell>
                          <TableCell>{route.interfaceAlias}</TableCell>
                          <TableCell align="right" sx={{ pr: 0 }}>{route.routeMetric}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </Box>
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
