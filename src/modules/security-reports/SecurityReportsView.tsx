import { useCallback, useEffect, useMemo, useState } from 'react';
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
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography
} from '@mui/material';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import CodeOutlinedIcon from '@mui/icons-material/CodeOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import { useI18n } from '../../renderer/i18n';
import type { ScanHistoryRecord } from '../../shared/scannerTypes';
import { compareScanSnapshots } from '../../shared/securityRules';
import type {
  SecurityAuditSummary,
  SecurityEventStatus,
  SecuritySeverity,
  TechnicalReportBundle,
  TechnicalReportFormat
} from '../../shared/securityTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

function severityColor(sev: SecuritySeverity): 'error' | 'warning' | 'info' | 'default' {
  if (sev === 'critical' || sev === 'high') return 'error';
  if (sev === 'medium') return 'warning';
  if (sev === 'low') return 'info';
  return 'default';
}

function statusColor(status: SecurityEventStatus): 'warning' | 'info' | 'success' {
  if (status === 'open') return 'warning';
  if (status === 'acknowledged') return 'info';
  return 'success';
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function SecurityReportsView() {
  const { t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [tab, setTab] = useState(0);
  const [summary, setSummary] = useState<SecurityAuditSummary | null>(null);
  const [bundle, setBundle] = useState<TechnicalReportBundle | null>(null);
  const [scans, setScans] = useState<ScanHistoryRecord[]>([]);
  const [auditing, setAuditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [banner, setBanner] = useState<{ severity: 'success' | 'info' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [sevFilter, setSevFilter] = useState<'ALL' | SecuritySeverity>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SecurityEventStatus>('ALL');

  // Historical scan diff selectors
  const [baselineId, setBaselineId] = useState<number | ''>('');
  const [targetId, setTargetId] = useState<number | ''>('');

  const loadAll = useCallback(async () => {
    if (!api) return;
    try {
      const [sec, hist, rep] = await Promise.all([
        api.getSecuritySummary(),
        api.listScanHistory(),
        api.getTechnicalReportBundle()
      ]);
      setSummary(sec);
      setScans(hist);
      setBundle(rep);
      if (hist.length >= 2) {
        setTargetId((cur) => (cur === '' ? hist[0].id : cur));
        setBaselineId((cur) => (cur === '' ? hist[1].id : cur));
      }
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  }, [api, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunAudit = async () => {
    if (!api) return;
    setAuditing(true);
    setBanner(null);
    try {
      const res = await api.runSecurityAudit();
      setSummary(res);
      setBundle(await api.getTechnicalReportBundle());
      setBanner({
        severity: 'success',
        text: t('sec.banner.audited', {
          score: res.score,
          open: res.totalOpen,
          added: res.newFindingsCount
        })
      });
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    } finally {
      setAuditing(false);
    }
  };

  const handleSetStatus = async (id: number, status: SecurityEventStatus) => {
    if (!api) return;
    try {
      await api.setSecurityEventStatus(id, status);
      setSummary(await api.getSecuritySummary());
      setBundle(await api.getTechnicalReportBundle());
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleClear = async (onlyResolved: boolean) => {
    if (!api) return;
    try {
      await api.clearSecurityEvents(onlyResolved);
      setSummary(await api.getSecuritySummary());
      setBundle(await api.getTechnicalReportBundle());
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleExport = async (format: TechnicalReportFormat) => {
    if (!api) return;
    setExporting(true);
    try {
      const res = await api.exportTechnicalReport(format);
      setBanner({ severity: res.ok ? 'success' : 'info', text: res.message });
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    } finally {
      setExporting(false);
    }
  };

  const filteredEvents = useMemo(() => {
    const list = summary?.events ?? [];
    return list.filter((ev) => {
      if (sevFilter !== 'ALL' && ev.severity !== sevFilter) return false;
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      return true;
    });
  }, [summary, sevFilter, statusFilter]);

  const comparison = useMemo(() => {
    if (baselineId === '' || targetId === '' || baselineId === targetId) return null;
    const base = scans.find((s) => s.id === baselineId);
    const tgt = scans.find((s) => s.id === targetId);
    if (!base || !tgt) return null;
    return compareScanSnapshots(base, tgt);
  }, [scans, baselineId, targetId]);

  const score = summary?.score ?? 100;
  const scoreColor = score >= 80 ? 'success.main' : score >= 50 ? 'warning.main' : 'error.main';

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
          <Typography variant="h6">{t('sec.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('sec.subtitle')}
          </Typography>
        </Box>
        <Button
          size="small"
          variant="contained"
          startIcon={auditing ? <CircularProgress size={14} color="inherit" /> : <SecurityOutlinedIcon />}
          disabled={auditing}
          onClick={() => void handleRunAudit()}
        >
          {auditing ? t('sec.auditing') : t('sec.runAudit')}
        </Button>
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* 4 KPI Cards */}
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
              {t('sec.kpi.score')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, color: scoreColor, mt: 0.4 }}>
              {score} / 100
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('sec.kpi.open')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, mt: 0.4 }}>
              {summary?.totalOpen ?? 0}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('sec.kpi.criticalHigh')}
            </Typography>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 700,
                fontFamily: MONO_FONT,
                color: (summary?.criticalCount ?? 0) + (summary?.highCount ?? 0) > 0 ? 'error.main' : 'text.primary',
                mt: 0.4
              }}
            >
              {summary?.criticalCount ?? 0} / {summary?.highCount ?? 0}
            </Typography>
          </CardContent>
        </Card>
        <Card>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Typography variant="caption" color="text.secondary">
              {t('sec.kpi.mediumLow')}
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: MONO_FONT, mt: 0.4 }}>
              {summary?.mediumCount ?? 0} / {summary?.lowCount ?? 0}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Main 3-Tab Card */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={tab} onChange={(_e, next: number) => setTab(next)} variant="scrollable">
            <Tab label={t('sec.tab.events', { count: filteredEvents.length })} />
            <Tab label={t('sec.tab.compare')} />
            <Tab label={t('sec.tab.reports')} />
          </Tabs>
        </Box>

        <CardContent sx={{ p: tab === 0 ? 0 : 2, '&:last-child': { pb: tab === 0 ? 0 : 2 } }}>
          {/* TAB 0: SECURITY EVENT LOG */}
          {tab === 0 && (
            <Box>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.25}
                alignItems={{ xs: 'stretch', sm: 'center' }}
                sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}
              >
                <FormControl size="small" sx={{ minWidth: 150 }}>
                  <InputLabel>{t('sec.col.severity')}</InputLabel>
                  <Select
                    label={t('sec.col.severity')}
                    value={sevFilter}
                    onChange={(e) => setSevFilter(e.target.value as 'ALL' | SecuritySeverity)}
                  >
                    <MenuItem value="ALL">{t('sec.filter.allSeverities')}</MenuItem>
                    {(['critical', 'high', 'medium', 'low', 'info'] as const).map((s) => (
                      <MenuItem key={s} value={s}>
                        {s.toUpperCase()}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl size="small" sx={{ minWidth: 150 }}>
                  <InputLabel>{t('sec.col.status')}</InputLabel>
                  <Select
                    label={t('sec.col.status')}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SecurityEventStatus)}
                  >
                    <MenuItem value="ALL">{t('sec.filter.allStatuses')}</MenuItem>
                    <MenuItem value="open">{t('sec.status.open')}</MenuItem>
                    <MenuItem value="acknowledged">{t('sec.status.acknowledged')}</MenuItem>
                    <MenuItem value="resolved">{t('sec.status.resolved')}</MenuItem>
                  </Select>
                </FormControl>

                <Box sx={{ flex: 1 }} />

                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => void handleClear(true)}
                  disabled={(summary?.events.filter((e) => e.status === 'resolved').length ?? 0) === 0}
                >
                  {t('sec.clearResolved')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<DeleteSweepOutlinedIcon fontSize="small" />}
                  onClick={() => void handleClear(false)}
                  disabled={(summary?.events.length ?? 0) === 0}
                >
                  {t('sec.clearAll')}
                </Button>
              </Stack>

              <TableContainer sx={{ maxHeight: 500 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow sx={{ '& th': { color: 'text.secondary', fontSize: '0.75rem' } }}>
                      <TableCell>{t('sec.col.severity')}</TableCell>
                      <TableCell>{t('sec.col.status')}</TableCell>
                      <TableCell>{t('sec.col.finding')}</TableCell>
                      <TableCell>{t('sec.col.source')}</TableCell>
                      <TableCell>{t('sec.col.entity')}</TableCell>
                      <TableCell align="right">{t('sec.col.hits')}</TableCell>
                      <TableCell align="right">{t('sec.col.actions')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredEvents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                          <Typography variant="body2" color="text.secondary">
                            {t('sec.empty.events')}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredEvents.map((ev) => (
                        <TableRow key={ev.id} hover sx={{ '& td': { verticalAlign: 'top', py: 0.9 } }}>
                          <TableCell>
                            <Chip
                              size="small"
                              color={severityColor(ev.severity)}
                              label={ev.severity.toUpperCase()}
                              sx={{ height: 20, fontFamily: MONO_FONT, fontWeight: 700, fontSize: '0.68rem' }}
                            />
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={statusColor(ev.status)}
                              label={t(`sec.status.${ev.status}`)}
                              sx={{ height: 20, fontSize: '0.7rem' }}
                            />
                          </TableCell>
                          <TableCell sx={{ maxWidth: 420 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {ev.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block">
                              {ev.description}
                            </Typography>
                            <Typography variant="caption" color="primary.main" display="block" sx={{ mt: 0.25 }}>
                              → {ev.recommendation}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.78rem' }}>{ev.sourceModule}</TableCell>
                          <TableCell sx={{ fontFamily: MONO_FONT, fontSize: '0.78rem' }}>
                            {ev.affectedEntity}
                          </TableCell>
                          <TableCell align="right" sx={{ fontFamily: MONO_FONT }}>
                            {ev.occurrenceCount}
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                              {ev.status === 'open' && (
                                <Button size="small" onClick={() => void handleSetStatus(ev.id, 'acknowledged')}>
                                  {t('sec.action.ack')}
                                </Button>
                              )}
                              {ev.status !== 'resolved' ? (
                                <Button
                                  size="small"
                                  color="success"
                                  onClick={() => void handleSetStatus(ev.id, 'resolved')}
                                >
                                  {t('sec.action.resolve')}
                                </Button>
                              ) : (
                                <Button size="small" onClick={() => void handleSetStatus(ev.id, 'open')}>
                                  {t('sec.action.reopen')}
                                </Button>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* TAB 1: SCAN HISTORY COMPARISON */}
          {tab === 1 && (
            <Stack spacing={2}>
              {scans.length < 2 ? (
                <Alert severity="info">{t('sec.compare.needTwo')}</Alert>
              ) : (
                <>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                    <FormControl size="small" fullWidth>
                      <InputLabel>{t('sec.compare.baseline')}</InputLabel>
                      <Select
                        label={t('sec.compare.baseline')}
                        value={baselineId}
                        onChange={(e) => setBaselineId(Number(e.target.value))}
                      >
                        {scans.map((s) => (
                          <MenuItem key={s.id} value={s.id}>
                            #{s.id} · {formatDateLabel(s.completedAt)} · {s.targetRange} ({s.hostsOnline} online)
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl size="small" fullWidth>
                      <InputLabel>{t('sec.compare.target')}</InputLabel>
                      <Select
                        label={t('sec.compare.target')}
                        value={targetId}
                        onChange={(e) => setTargetId(Number(e.target.value))}
                      >
                        {scans.map((s) => (
                          <MenuItem key={s.id} value={s.id}>
                            #{s.id} · {formatDateLabel(s.completedAt)} · {s.targetRange} ({s.hostsOnline} online)
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Stack>

                  {comparison && (
                    <Stack spacing={2}>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Chip
                          size="small"
                          color="success"
                          variant="outlined"
                          label={t('sec.compare.added', { count: comparison.addedHosts.length })}
                        />
                        <Chip
                          size="small"
                          color="error"
                          variant="outlined"
                          label={t('sec.compare.removed', { count: comparison.removedHosts.length })}
                        />
                        <Chip
                          size="small"
                          color="warning"
                          variant="outlined"
                          label={t('sec.compare.changed', { count: comparison.changedHosts.length })}
                        />
                        <Chip
                          size="small"
                          variant="outlined"
                          label={t('sec.compare.unchanged', { count: comparison.unchangedCount })}
                        />
                      </Stack>

                      {comparison.addedHosts.length === 0 &&
                      comparison.removedHosts.length === 0 &&
                      comparison.changedHosts.length === 0 ? (
                        <Alert severity="success">{t('sec.compare.none')}</Alert>
                      ) : (
                        <Stack spacing={1.5}>
                          {comparison.addedHosts.length > 0 && (
                            <Box>
                              <Typography variant="subtitle2" color="success.main" gutterBottom>
                                {t('sec.compare.added', { count: comparison.addedHosts.length })}
                              </Typography>
                              {comparison.addedHosts.map((h) => (
                                <Typography key={h.ip} variant="body2" sx={{ fontFamily: MONO_FONT }}>
                                  + {h.ip} · {h.mac || '—'} · {h.vendor || '—'} · {h.hostname || '—'}
                                </Typography>
                              ))}
                            </Box>
                          )}

                          {comparison.removedHosts.length > 0 && (
                            <Box>
                              <Typography variant="subtitle2" color="error.main" gutterBottom>
                                {t('sec.compare.removed', { count: comparison.removedHosts.length })}
                              </Typography>
                              {comparison.removedHosts.map((h) => (
                                <Typography key={h.ip} variant="body2" sx={{ fontFamily: MONO_FONT }}>
                                  - {h.ip} · {h.mac || '—'} · {h.vendor || '—'} · {h.hostname || '—'}
                                </Typography>
                              ))}
                            </Box>
                          )}

                          {comparison.changedHosts.length > 0 && (
                            <Box>
                              <Typography variant="subtitle2" color="warning.main" gutterBottom>
                                {t('sec.compare.changed', { count: comparison.changedHosts.length })}
                              </Typography>
                              {comparison.changedHosts.map((c) => (
                                <Typography key={c.ip} variant="body2" sx={{ fontFamily: MONO_FONT }}>
                                  ~ {c.ip}
                                  {c.beforeMac !== c.afterMac ? ` | MAC: ${c.beforeMac} → ${c.afterMac}` : ''}
                                  {c.beforeHostname !== c.afterHostname
                                    ? ` | Host: ${c.beforeHostname || '—'} → ${c.afterHostname || '—'}`
                                    : ''}
                                  {c.addedPorts.length > 0 ? ` | +Ports: ${c.addedPorts.join(',')}` : ''}
                                  {c.removedPorts.length > 0 ? ` | -Ports: ${c.removedPorts.join(',')}` : ''}
                                </Typography>
                              ))}
                            </Box>
                          )}
                        </Stack>
                      )}
                    </Stack>
                  )}
                </>
              )}
            </Stack>
          )}

          {/* TAB 2: TECHNICAL REPORTS & AI INCIDENT DATASET */}
          {tab === 2 && (
            <Stack spacing={2}>
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  {t('sec.reports.heading')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {t('sec.reports.desc')}
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    variant="contained"
                    startIcon={<PictureAsPdfOutlinedIcon />}
                    disabled={exporting}
                    onClick={() => void handleExport('pdf')}
                  >
                    {t('sec.reports.exportPdf')}
                  </Button>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<CodeOutlinedIcon />}
                    disabled={exporting}
                    onClick={() => void handleExport('html')}
                  >
                    {t('sec.reports.exportHtml')}
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<TableChartOutlinedIcon />}
                    disabled={exporting}
                    onClick={() => void handleExport('csv')}
                  >
                    {t('sec.reports.exportCsv')}
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<DataObjectOutlinedIcon />}
                    disabled={exporting}
                    onClick={() => void handleExport('json')}
                  >
                    {t('sec.reports.exportJson')}
                  </Button>
                  <Button
                    variant="outlined"
                    color="secondary"
                    startIcon={<AutoAwesomeOutlinedIcon />}
                    disabled={exporting}
                    onClick={() => void handleExport('incident-dataset')}
                  >
                    {t('sec.reports.exportDataset')}
                  </Button>
                </Stack>
              </Box>

              <Divider />

              {bundle && (
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    {t('sec.reports.previewHeading')}
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                    <Chip
                      size="small"
                      variant="outlined"
                      sx={{ fontFamily: MONO_FONT }}
                      label={`${t('sec.kpi.score')}: ${bundle.securityScore}/100`}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      sx={{ fontFamily: MONO_FONT }}
                      label={t('sec.reports.devices', {
                        online: bundle.onlineDeviceCount,
                        total: bundle.deviceCount
                      })}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      sx={{ fontFamily: MONO_FONT }}
                      label={t('sec.reports.scans', { count: bundle.scanHistoryCount })}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      sx={{ fontFamily: MONO_FONT }}
                      label={t('sec.reports.topology', {
                        nodes: bundle.topologySummary.nodeCount,
                        edges: bundle.topologySummary.edgeCount
                      })}
                    />
                  </Stack>
                  <Alert severity="info">{t('sec.reports.datasetNote')}</Alert>
                </Box>
              )}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
