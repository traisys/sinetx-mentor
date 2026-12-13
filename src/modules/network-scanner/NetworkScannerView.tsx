import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useI18n, type TranslationKey } from '../../renderer/i18n';
import { formatTimestamp } from '../../shared/format';
import { VALID_DEVICE_CATEGORIES } from '../../shared/scannerParsers';
import type {
  DeviceCategory,
  LocalSubnetSuggestion,
  NetworkDeviceRecord,
  ScanHistoryRecord,
  ScanPortProfile,
  ScanProgressSnapshot,
  ScannedHostResult
} from '../../shared/scannerTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

type ScannerTab = 'results' | 'registry' | 'history';

interface DeviceFormState {
  id?: number;
  ip: string;
  mac: string;
  hostname: string;
  customName: string;
  deviceType: DeviceCategory;
  notes: string;
}

const EMPTY_FORM: DeviceFormState = {
  ip: '',
  mac: '',
  hostname: '',
  customName: '',
  deviceType: 'workstation',
  notes: ''
};

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function NetworkScannerView() {
  const { t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [tab, setTab] = useState<ScannerTab>('results');
  const [subnets, setSubnets] = useState<LocalSubnetSuggestion[]>([]);
  const [targetRange, setTargetRange] = useState('192.168.0.0/24');
  const [portProfile, setPortProfile] = useState<ScanPortProfile>('quick');

  const [progress, setProgress] = useState<ScanProgressSnapshot | null>(null);
  const [scanResults, setScanResults] = useState<ScannedHostResult[]>([]);
  const [missingHosts, setMissingHosts] = useState<ScannedHostResult[]>([]);
  const [devices, setDevices] = useState<NetworkDeviceRecord[]>([]);
  const [history, setHistory] = useState<ScanHistoryRecord[]>([]);
  const [searchFilter, setSearchFilter] = useState('');
  const [banner, setBanner] = useState<{ severity: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Device Add / Edit modal state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<DeviceFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const activeSessionRef = useRef<string | null>(null);

  const loadPersisted = useCallback(async () => {
    if (!api) return;
    try {
      const [devList, histList] = await Promise.all([
        api.listNetworkDevices(),
        api.listScanHistory()
      ]);
      setDevices(devList);
      setHistory(histList);
    } catch {
      // Ignore transient load error.
    }
  }, [api]);

  useEffect(() => {
    if (!api) return;
    void api
      .getLocalSubnets()
      .then((list) => {
        setSubnets(list);
        if (list.length > 0) {
          setTargetRange(list[0].cidr);
        }
      })
      .catch(() => undefined);
    void loadPersisted();
  }, [api, loadPersisted]);

  useEffect(() => {
    if (!api) return undefined;
    const unsub = api.onScanEvent((event) => {
      if (activeSessionRef.current && event.sessionId !== activeSessionRef.current) return;
      if (event.kind === 'progress' && event.progress) {
        setProgress(event.progress);
      } else if (event.kind === 'host' && event.host) {
        setScanResults((prev) => {
          const exists = prev.some((h) => h.ip === event.host!.ip);
          return exists ? prev : prev.concat(event.host!);
        });
      } else if (event.kind === 'complete') {
        activeSessionRef.current = null;
        if (event.progress) setProgress(event.progress);
        if (event.historyRecord) {
          setScanResults(event.historyRecord.results);
          setBanner({
            severity: 'success',
            text: t('scan.summary.banner', {
              online: event.historyRecord.hostsOnline,
              newCount: event.historyRecord.newDevices,
              missingCount: event.historyRecord.missingDevices
            })
          });
        }
        setMissingHosts(event.missingHosts ?? []);
        void loadPersisted();
      } else if (event.kind === 'cancelled') {
        activeSessionRef.current = null;
        setProgress((prev) => (prev ? { ...prev, running: false } : null));
      } else if (event.kind === 'error') {
        activeSessionRef.current = null;
        setProgress((prev) => (prev ? { ...prev, running: false } : null));
        setBanner({ severity: 'error', text: event.error ?? 'Scan failed.' });
      }
    });
    return () => unsub();
  }, [api, loadPersisted, t]);

  const isRunning = Boolean(progress?.running);

  const handleStartScan = async () => {
    if (!api) return;
    setBanner(null);
    setScanResults([]);
    setMissingHosts([]);
    setTab('results');
    try {
      const initial = await api.startNetworkScan({ targetRange, portProfile });
      activeSessionRef.current = initial.sessionId;
      setProgress(initial);
    } catch (error) {
      setBanner({ severity: 'error', text: describe(error) });
    }
  };

  const handleStopScan = async () => {
    if (!api) return;
    await api.stopNetworkScan();
  };

  const openAddDialog = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditForDevice = (dev: NetworkDeviceRecord) => {
    setForm({
      id: dev.id,
      ip: dev.ip,
      mac: dev.mac,
      hostname: dev.hostname,
      customName: dev.customName,
      deviceType: dev.deviceType,
      notes: dev.notes
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditForScannedHost = (host: ScannedHostResult) => {
    const existing = devices.find(
      (d) => (host.mac && d.mac && d.mac.toLowerCase() === host.mac.toLowerCase()) || d.ip === host.ip
    );
    if (existing) {
      openEditForDevice(existing);
    } else {
      setForm({
        ip: host.ip,
        mac: host.mac,
        hostname: host.hostname,
        customName: '',
        deviceType: 'unknown',
        notes: ''
      });
      setFormError(null);
      setDialogOpen(true);
    }
  };

  const handleSaveDevice = async () => {
    if (!api) return;
    setFormError(null);
    try {
      await api.upsertNetworkDevice({
        id: form.id,
        ip: form.ip,
        mac: form.mac,
        hostname: form.hostname,
        customName: form.customName,
        deviceType: form.deviceType,
        notes: form.notes,
        isManual: !form.id
      });
      setDialogOpen(false);
      await loadPersisted();
    } catch (error) {
      setFormError(describe(error));
    }
  };

  const handleDeleteDevice = async (id: number) => {
    if (!api) return;
    try {
      await api.deleteNetworkDevice(id);
      await loadPersisted();
    } catch (error) {
      setBanner({ severity: 'error', text: describe(error) });
    }
  };

  const deviceTypeLabel = (category: DeviceCategory): string =>
    t(`scan.type.${category}` as TranslationKey);

  const combinedResults = useMemo(
    () => scanResults.concat(missingHosts),
    [scanResults, missingHosts]
  );

  const filteredResults = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return combinedResults;
    return combinedResults.filter(
      (h) =>
        h.ip.toLowerCase().includes(q) ||
        h.mac.toLowerCase().includes(q) ||
        h.vendor.toLowerCase().includes(q) ||
        h.hostname.toLowerCase().includes(q)
    );
  }, [combinedResults, searchFilter]);

  const filteredDevices = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(
      (d) =>
        d.ip.toLowerCase().includes(q) ||
        d.mac.toLowerCase().includes(q) ||
        d.vendor.toLowerCase().includes(q) ||
        d.hostname.toLowerCase().includes(q) ||
        d.customName.toLowerCase().includes(q) ||
        d.notes.toLowerCase().includes(q)
    );
  }, [devices, searchFilter]);

  const progressPct =
    progress && progress.totalCount > 0
      ? Math.min(100, Math.round((progress.scannedCount / progress.totalCount) * 100))
      : 0;

  return (
    <Stack spacing={2}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
      >
        <Box>
          <Typography variant="h6">{t('scan.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('scan.subtitle')}
          </Typography>
        </Box>

        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={openAddDialog}
        >
          {t('scan.registry.add')}
        </Button>
      </Stack>

      {/* Scan Controls Card */}
      <Card>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack spacing={1.25}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', md: 'center' }}
            >
              <TextField
                size="small"
                label={t('scan.targetLabel')}
                placeholder={t('scan.targetPlaceholder')}
                value={targetRange}
                disabled={isRunning}
                onChange={(e) => setTargetRange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isRunning) void handleStartScan();
                }}
                sx={{ flex: 1 }}
              />

              <FormControl size="small" sx={{ minWidth: 240 }}>
                <InputLabel>{t('scan.portsProfile')}</InputLabel>
                <Select
                  label={t('scan.portsProfile')}
                  value={portProfile}
                  disabled={isRunning}
                  onChange={(e) => setPortProfile(e.target.value as ScanPortProfile)}
                >
                  <MenuItem value="none">{t('scan.ports.none')}</MenuItem>
                  <MenuItem value="quick">{t('scan.ports.quick')}</MenuItem>
                  <MenuItem value="extended">{t('scan.ports.extended')}</MenuItem>
                </Select>
              </FormControl>

              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  startIcon={<PlayArrowIcon />}
                  disabled={isRunning || !targetRange.trim()}
                  onClick={() => void handleStartScan()}
                >
                  {t('scan.start')}
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  startIcon={<StopIcon />}
                  disabled={!isRunning}
                  onClick={() => void handleStopScan()}
                >
                  {t('scan.stop')}
                </Button>
              </Stack>
            </Stack>

            {/* Detected local subnet suggestions */}
            {subnets.length > 0 && (
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
                {subnets.map((sub) => (
                  <Chip
                    key={sub.cidr}
                    size="small"
                    clickable
                    disabled={isRunning}
                    color={targetRange === sub.cidr ? 'primary' : 'default'}
                    variant={targetRange === sub.cidr ? 'filled' : 'outlined'}
                    label={`${sub.interfaceName}: ${sub.cidr}`}
                    onClick={() => setTargetRange(sub.cidr)}
                    sx={{ height: 22, fontSize: '0.72rem' }}
                  />
                ))}
              </Stack>
            )}

            {progress && isRunning && (
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    {t('scan.progress', {
                      scanned: progress.scannedCount,
                      total: progress.totalCount,
                      online: progress.onlineCount
                    })}
                  </Typography>
                  <Typography variant="caption" sx={{ fontFamily: MONO_FONT }}>
                    {progressPct}%
                  </Typography>
                </Stack>
                <LinearProgress variant="determinate" value={progressPct} sx={{ borderRadius: 1 }} />
              </Box>
            )}
          </Stack>
        </CardContent>
      </Card>

      {banner && (
        <Alert severity={banner.severity} variant="outlined" onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Results / Registry / History Tabs */}
      <Card>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'center' }}
          justifyContent="space-between"
          sx={{ px: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tabs value={tab} onChange={(_e, next: ScannerTab) => setTab(next)}>
            <Tab
              value="results"
              label={t('scan.tab.results', { count: combinedResults.length })}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            />
            <Tab
              value="registry"
              label={t('scan.tab.registry', { count: devices.length })}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            />
            <Tab
              value="history"
              label={t('scan.tab.history', { count: history.length })}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            />
          </Tabs>

          <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 0.75 }}>
            {tab !== 'history' && (
              <TextField
                size="small"
                placeholder={t('scan.filterPlaceholder')}
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                sx={{ width: { xs: '100%', sm: 260 } }}
              />
            )}
            <IconButton size="small" onClick={() => void loadPersisted()}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Stack>

        <CardContent>
          {/* TAB 1: SCAN RESULTS */}
          {tab === 'results' && (
            <>
              {filteredResults.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('scan.empty.results')}
                </Typography>
              ) : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                        <TableCell sx={{ pl: 0 }}>{t('scan.col.status')}</TableCell>
                        <TableCell>{t('scan.col.ip')}</TableCell>
                        <TableCell>{t('scan.col.mac')}</TableCell>
                        <TableCell>{t('scan.col.vendor')}</TableCell>
                        <TableCell>{t('scan.col.name')}</TableCell>
                        <TableCell align="right">{t('scan.col.rtt')}</TableCell>
                        <TableCell>{t('scan.col.ports')}</TableCell>
                        <TableCell align="right" sx={{ pr: 0 }}>{t('scan.col.actions')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredResults.map((host) => {
                        const reg = devices.find(
                          (d) =>
                            (host.mac && d.mac && d.mac.toLowerCase() === host.mac.toLowerCase()) ||
                            d.ip === host.ip
                        );
                        return (
                          <TableRow key={`${host.ip}-${host.diffState}`} sx={{ '& td': { py: 0.65 } }}>
                            <TableCell sx={{ pl: 0 }}>
                              <Chip
                                size="small"
                                label={
                                  host.diffState === 'new'
                                    ? t('scan.diff.new')
                                    : host.diffState === 'missing'
                                      ? t('scan.diff.missing')
                                      : t('scan.diff.online')
                                }
                                color={
                                  host.diffState === 'new'
                                    ? 'secondary'
                                    : host.diffState === 'missing'
                                      ? 'warning'
                                      : 'success'
                                }
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </TableCell>
                            <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem', fontWeight: 600 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <span>{host.ip}</span>
                                {host.isLocalHost && (
                                  <Chip
                                    size="small"
                                    label={t('scan.localBadge')}
                                    color="primary"
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: '0.65rem' }}
                                  />
                                )}
                              </Stack>
                            </TableCell>
                            <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.76rem' }}>
                              {host.mac || '—'}
                            </TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>{host.vendor || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>
                              {reg?.customName ? (
                                <Box>
                                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>
                                    {reg.customName}
                                  </Typography>
                                  {host.hostname && (
                                    <Typography variant="caption" color="text.secondary">
                                      {host.hostname}
                                    </Typography>
                                  )}
                                </Box>
                              ) : (
                                host.hostname || '—'
                              )}
                            </TableCell>
                            <TableCell align="right" sx={{ fontFamily: MONO_FONT, fontSize: '0.76rem' }}>
                              {host.rttMs !== null ? `${host.rttMs} ms` : '—'}
                            </TableCell>
                            <TableCell>
                              {host.openPorts.length > 0 ? (
                                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                                  {host.openPorts.map((p) => (
                                    <Chip
                                      key={p.port}
                                      size="small"
                                      variant="outlined"
                                      label={p.service !== '—' ? `${p.port}/${p.service}` : String(p.port)}
                                      sx={{ height: 19, fontSize: '0.68rem', fontFamily: MONO_FONT }}
                                    />
                                  ))}
                                </Stack>
                              ) : (
                                '—'
                              )}
                            </TableCell>
                            <TableCell align="right" sx={{ pr: 0 }}>
                              <Tooltip title={t('scan.registry.edit')}>
                                <IconButton size="small" onClick={() => openEditForScannedHost(host)}>
                                  <EditOutlinedIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </Box>
              )}
            </>
          )}

          {/* TAB 2: PERSISTENT SQLITE DEVICE REGISTRY */}
          {tab === 'registry' && (
            <>
              {filteredDevices.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('scan.empty.registry')}
                </Typography>
              ) : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                        <TableCell sx={{ pl: 0 }}>{t('scan.col.status')}</TableCell>
                        <TableCell>{t('scan.col.ip')}</TableCell>
                        <TableCell>{t('scan.col.mac')}</TableCell>
                        <TableCell>{t('scan.col.vendor')}</TableCell>
                        <TableCell>{t('scan.col.name')}</TableCell>
                        <TableCell>{t('scan.col.type')}</TableCell>
                        <TableCell>{t('scan.col.lastSeen')}</TableCell>
                        <TableCell align="right" sx={{ pr: 0 }}>{t('scan.col.actions')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredDevices.map((dev) => (
                        <TableRow key={dev.id} sx={{ '& td': { py: 0.65 } }}>
                          <TableCell sx={{ pl: 0 }}>
                            <Chip
                              size="small"
                              label={
                                dev.lastStatus === 'online'
                                  ? t('scan.status.online')
                                  : t('scan.status.offline')
                              }
                              color={dev.lastStatus === 'online' ? 'success' : 'default'}
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.7rem' }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem', fontWeight: 600 }}>
                            {dev.ip}
                          </TableCell>
                          <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.76rem' }}>
                            {dev.mac || '—'}
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.78rem' }}>{dev.vendor || '—'}</TableCell>
                          <TableCell sx={{ fontSize: '0.78rem' }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>
                              {dev.customName || dev.hostname || '—'}
                            </Typography>
                            {dev.notes && (
                              <Typography variant="caption" color="text.secondary" display="block">
                                {dev.notes}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={deviceTypeLabel(dev.deviceType)}
                              sx={{ height: 20, fontSize: '0.68rem' }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.74rem', color: 'text.secondary' }}>
                            {formatTimestamp(dev.lastSeenAt)}
                          </TableCell>
                          <TableCell align="right" sx={{ pr: 0 }}>
                            <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                              <Tooltip title={t('scan.registry.edit')}>
                                <IconButton size="small" onClick={() => openEditForDevice(dev)}>
                                  <EditOutlinedIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title={t('scan.registry.delete')}>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => void handleDeleteDevice(dev.id)}
                                >
                                  <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
            </>
          )}

          {/* TAB 3: SCAN HISTORY */}
          {tab === 'history' && (
            <>
              {history.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('scan.empty.history')}
                </Typography>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell sx={{ pl: 0 }}>{t('scan.history.colDate')}</TableCell>
                      <TableCell>{t('scan.history.colTarget')}</TableCell>
                      <TableCell align="right">{t('scan.history.colScanned')}</TableCell>
                      <TableCell align="right">{t('scan.history.colOnline')}</TableCell>
                      <TableCell align="right">{t('scan.history.colChanges')}</TableCell>
                      <TableCell align="right" sx={{ pr: 0 }}>{t('scan.col.actions')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {history.map((rec) => (
                      <TableRow key={rec.id} sx={{ '& td': { py: 0.65, fontSize: '0.78rem' } }}>
                        <TableCell sx={{ pl: 0 }}>{formatTimestamp(rec.completedAt)}</TableCell>
                        <TableCell sx={{ fontFamily: MONO_FONT }}>{rec.targetRange}</TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          {rec.hostsScanned}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT, fontWeight: 600 }}>
                          {rec.hostsOnline}
                        </TableCell>
                        <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                          +{rec.newDevices} / -{rec.missingDevices}
                        </TableCell>
                        <TableCell align="right" sx={{ pr: 0 }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => {
                              setScanResults(rec.results);
                              setMissingHosts([]);
                              setTab('results');
                            }}
                          >
                            {t('scan.history.view')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Device Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          {form.id ? t('scan.registry.editTitle') : t('scan.registry.addTitle')}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField
              size="small"
              label={t('scan.col.ip')}
              value={form.ip}
              onChange={(e) => setForm((prev) => ({ ...prev, ip: e.target.value }))}
              required
            />
            <TextField
              size="small"
              label={t('scan.col.mac')}
              placeholder="aa:bb:cc:dd:ee:ff"
              value={form.mac}
              onChange={(e) => setForm((prev) => ({ ...prev, mac: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('scan.registry.customName')}
              placeholder="e.g. Dell PowerEdge R420"
              value={form.customName}
              onChange={(e) => setForm((prev) => ({ ...prev, customName: e.target.value }))}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>{t('scan.registry.deviceType')}</InputLabel>
              <Select
                label={t('scan.registry.deviceType')}
                value={form.deviceType}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, deviceType: e.target.value as DeviceCategory }))
                }
              >
                {VALID_DEVICE_CATEGORIES.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {deviceTypeLabel(cat)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              multiline
              minRows={2}
              label={t('scan.registry.notes')}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('scan.registry.cancel')}</Button>
          <Button variant="contained" onClick={() => void handleSaveDevice()}>
            {t('scan.registry.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
