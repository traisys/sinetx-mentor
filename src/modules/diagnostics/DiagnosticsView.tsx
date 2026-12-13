import { useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SaveIcon from '@mui/icons-material/Save';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import MemoryIcon from '@mui/icons-material/Memory';
import DesktopWindowsIcon from '@mui/icons-material/DesktopWindows';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import { useI18n } from '../../renderer/i18n';
import { formatRuntimeInfoRows, formatSystemInfoRows, formatTimestamp } from '../../shared/format';
import type {
  DiagnosticResult,
  RuntimeInformation,
  SystemInformation,
  TestReport
} from '../../shared/types';

export type DiagnosticBanner = {
  severity: 'success' | 'error' | 'info';
  text: string;
} | null;

export interface DiagnosticsViewProps {
  system: SystemInformation | null;
  runtime: RuntimeInformation | null;
  diagnostics: DiagnosticResult[];
  loadedReport: TestReport | null;
  running: boolean;
  busy: boolean;
  banner: DiagnosticBanner;
  onDismissBanner: () => void;
  onRefreshSystem: () => void;
  onRunDiagnostics: () => void;
  onSaveReport: () => void;
  onLoadReport: () => void;
  onCloseReport: () => void;
}

const STATUS_COLORS: Record<
  DiagnosticResult['status'],
  'default' | 'success' | 'warning' | 'error' | 'info'
> = {
  'NOT TESTED': 'default',
  RUNNING: 'info',
  PASSED: 'success',
  FAILED: 'error'
};

function StatusIcon({ status }: { status: DiagnosticResult['status'] }) {
  if (status === 'PASSED') return <CheckCircleIcon fontSize="small" color="success" />;
  if (status === 'FAILED') return <ErrorIcon fontSize="small" color="error" />;
  if (status === 'RUNNING') return <AutorenewIcon fontSize="small" color="info" />;
  return <RadioButtonUncheckedIcon fontSize="small" color="disabled" />;
}

function InfoTable({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <Table size="small">
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label} sx={{ '& td': { border: 0, py: 0.75, verticalAlign: 'top' } }}>
            <TableCell sx={{ color: 'text.secondary', width: '42%', pl: 0 }}>{row.label}</TableCell>
            <TableCell sx={{ fontWeight: 500, wordBreak: 'break-word', pr: 0 }}>
              {row.value}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * Self-contained core self-test dashboard mounted inside Settings.
 */
export function DiagnosticsView({
  system,
  runtime,
  diagnostics,
  loadedReport,
  running,
  busy,
  banner,
  onDismissBanner,
  onRefreshSystem,
  onRunDiagnostics,
  onSaveReport,
  onLoadReport,
  onCloseReport
}: DiagnosticsViewProps) {
  const { t } = useI18n();
  const systemRows = useMemo(() => (system ? formatSystemInfoRows(system) : []), [system]);
  const runtimeRows = useMemo(() => (runtime ? formatRuntimeInfoRows(runtime) : []), [runtime]);
  const passed = diagnostics.filter((d) => d.status === 'PASSED').length;
  const failed = diagnostics.filter((d) => d.status === 'FAILED').length;

  return (
    <>
      <Stack direction="row" spacing={1.25} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        <Button
          size="small"
          variant="contained"
          startIcon={<RefreshIcon />}
          onClick={onRefreshSystem}
          disabled={busy || running}
        >
          {t('diag.refreshSystem')}
        </Button>
        <Button
          size="small"
          variant="contained"
          color="secondary"
          startIcon={running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
          onClick={onRunDiagnostics}
          disabled={running}
        >
          {t('diag.runSuite')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<SaveIcon />}
          onClick={onSaveReport}
          disabled={busy || running}
        >
          {t('diag.saveReport')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<FolderOpenIcon />}
          onClick={onLoadReport}
          disabled={busy || running}
        >
          {t('diag.loadReport')}
        </Button>
      </Stack>

      {banner && (
        <Alert
          severity={banner.severity}
          onClose={onDismissBanner}
          sx={{ mb: 2 }}
          variant="outlined"
        >
          {banner.text}
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <Card>
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <DesktopWindowsIcon fontSize="small" color="primary" />
              <Typography variant="subtitle2">{t('diag.systemInfo')}</Typography>
            </Stack>
            <Divider sx={{ mb: 1 }} />
            {systemRows.length > 0 ? (
              <InfoTable rows={systemRows} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {t('diag.collectingSystem')}
              </Typography>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <MemoryIcon fontSize="small" color="primary" />
              <Typography variant="subtitle2">{t('diag.runtimeInfo')}</Typography>
            </Stack>
            <Divider sx={{ mb: 1 }} />
            {runtimeRows.length > 0 ? (
              <InfoTable rows={runtimeRows} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {t('diag.readingRuntime')}
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>

      <Card sx={{ mt: 2 }}>
        <CardContent>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1 }}
          >
            <Typography variant="subtitle2">{t('diag.results')}</Typography>
            <Stack direction="row" spacing={1}>
              <Chip
                size="small"
                label={t('diag.passed', { count: passed })}
                color="success"
                variant="outlined"
              />
              <Chip
                size="small"
                label={t('diag.failed', { count: failed })}
                color={failed > 0 ? 'error' : 'default'}
                variant="outlined"
              />
            </Stack>
          </Stack>
          <Divider sx={{ mb: 1 }} />
          {running && <LinearProgress sx={{ mb: 1, borderRadius: 1 }} />}
          <Stack divider={<Divider />} spacing={0}>
            {diagnostics.map((item) => (
              <Box
                key={item.id}
                sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, py: 1.1 }}
              >
                <Box sx={{ mt: 0.2 }}>
                  <StatusIcon status={item.status} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {item.label}
                    </Typography>
                    <Chip
                      size="small"
                      label={item.status}
                      color={STATUS_COLORS[item.status]}
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                    {item.durationMs > 0 && (
                      <Typography variant="caption" color="text.secondary">
                        {item.durationMs} ms
                      </Typography>
                    )}
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    component="div"
                    sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', mt: 0.3 }}
                  >
                    {item.message}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Stack>
        </CardContent>
      </Card>

      {loadedReport && (
        <Card sx={{ mt: 2 }}>
          <CardContent>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ mb: 1 }}
            >
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <FolderOpenIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2">{t('diag.loadedReport')}</Typography>
                <Chip
                  size="small"
                  label={formatTimestamp(loadedReport.createdAt)}
                  variant="outlined"
                />
                <Chip size="small" label={`v${loadedReport.applicationVersion}`} variant="outlined" />
              </Stack>
              <Button size="small" onClick={onCloseReport}>
                {t('diag.close')}
              </Button>
            </Stack>
            <Divider sx={{ mb: 1 }} />
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                gap: 2,
                mt: 1.5
              }}
            >
              <Box>
                <InfoTable rows={formatSystemInfoRows(loadedReport.systemInformation)} />
              </Box>
              <Box>
                <InfoTable rows={formatRuntimeInfoRows(loadedReport.runtimeInformation)} />
              </Box>
            </Box>
            <Divider sx={{ my: 1.5 }} />
            <Stack spacing={0.75} sx={{ mt: 0.75 }}>
              {loadedReport.diagnostics.map((item) => (
                <Stack key={item.id} direction="row" spacing={1} alignItems="flex-start">
                  <StatusIcon status={item.status} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {item.label}
                      </Typography>
                      <Chip
                        size="small"
                        label={item.status}
                        color={STATUS_COLORS[item.status]}
                        sx={{ height: 20, fontSize: '0.7rem' }}
                      />
                    </Stack>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="div"
                      sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                    >
                      {item.message}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}
    </>
  );
}
