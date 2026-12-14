import { useEffect, useState } from 'react';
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
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined';
import TranslateOutlinedIcon from '@mui/icons-material/TranslateOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { AiMentorSettingsCard } from '../../modules/ai-mentor';
import { DiagnosticsView, type DiagnosticBanner } from '../../modules/diagnostics';
import { useI18n } from '../i18n';
import type { AiMentorSettingsView } from '../../shared/aiTypes';
import type { CaptureEnvironmentStatus } from '../../shared/captureTypes';
import type {
  AppLanguage,
  DiagnosticResult,
  ResolvedTheme,
  RuntimeInformation,
  SystemInformation,
  TestReport,
  ThemeName
} from '../../shared/types';
import { APP_NAME, APP_VERSION } from '../../shared/types';

export interface SettingsPageProps {
  themePreference: ThemeName;
  resolvedTheme: ResolvedTheme;
  onThemeChange: (next: ThemeName) => void;
  language: AppLanguage;
  onLanguageChange: (next: AppLanguage) => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  captureEnv: CaptureEnvironmentStatus | null;
  captureEnvLoading: boolean;
  wiresharkPath: string;
  maxPacketBuffer: number;
  onRecheckCaptureEnv: () => void;
  onSaveWiresharkPath: (path: string) => void;
  onSaveMaxPacketBuffer: (limit: number) => void;
  system: SystemInformation | null;
  runtime: RuntimeInformation | null;
  diagnostics: DiagnosticResult[];
  loadedReport: TestReport | null;
  runningDiagnostics: boolean;
  busyDiagnostics: boolean;
  banner: DiagnosticBanner;
  onDismissBanner: () => void;
  onRefreshSystem: () => void;
  onRunDiagnostics: () => void;
  onSaveReport: () => void;
  onLoadReport: () => void;
  onCloseReport: () => void;
  aiSettings: AiMentorSettingsView | null;
  onAiSettingsUpdated: (next: AiMentorSettingsView) => void;
}

const BUFFER_PRESETS = [5000, 20000, 50000, 100000];

export function SettingsPage({
  themePreference,
  resolvedTheme,
  onThemeChange,
  language,
  onLanguageChange,
  sidebarCollapsed,
  onToggleSidebar,
  captureEnv,
  captureEnvLoading,
  wiresharkPath,
  maxPacketBuffer,
  onRecheckCaptureEnv,
  onSaveWiresharkPath,
  onSaveMaxPacketBuffer,
  system,
  runtime,
  diagnostics,
  loadedReport,
  runningDiagnostics,
  busyDiagnostics,
  banner,
  onDismissBanner,
  onRefreshSystem,
  onRunDiagnostics,
  onSaveReport,
  onLoadReport,
  onCloseReport,
  aiSettings,
  onAiSettingsUpdated
}: SettingsPageProps) {
  const { t } = useI18n();
  const [pathDraft, setPathDraft] = useState(wiresharkPath);
  const [bufferDraft, setBufferDraft] = useState(maxPacketBuffer);

  useEffect(() => {
    setPathDraft(wiresharkPath);
  }, [wiresharkPath]);

  useEffect(() => {
    setBufferDraft(maxPacketBuffer);
  }, [maxPacketBuffer]);

  const resolvedThemeLabel =
    resolvedTheme === 'dark' ? t('theme.short.dark') : t('theme.short.light');

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h6">{t('settings.title')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('settings.subtitle')}
        </Typography>
      </Box>

      {/* Appearance & Language */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('settings.appearance.heading')}
          </Typography>
          <Divider sx={{ mb: 2 }} />

          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={2}
            >
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('settings.theme.title')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('settings.theme.desc', { resolved: resolvedThemeLabel })}
                </Typography>
              </Box>

              <ToggleButtonGroup
                size="small"
                exclusive
                value={themePreference}
                aria-label={t('theme.ariaLabel')}
                onChange={(_event, value: ThemeName | null) => {
                  if (value) onThemeChange(value);
                }}
              >
                <ToggleButton value="light" sx={{ textTransform: 'none', gap: 0.75, px: 1.5 }}>
                  <LightModeOutlinedIcon sx={{ fontSize: 16 }} />
                  {t('theme.short.light')}
                </ToggleButton>
                <ToggleButton value="dark" sx={{ textTransform: 'none', gap: 0.75, px: 1.5 }}>
                  <DarkModeOutlinedIcon sx={{ fontSize: 16 }} />
                  {t('theme.short.dark')}
                </ToggleButton>
                <ToggleButton value="system" sx={{ textTransform: 'none', gap: 0.75, px: 1.5 }}>
                  <SettingsBrightnessOutlinedIcon sx={{ fontSize: 16 }} />
                  {t('theme.short.system')}
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <Divider />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={2}
            >
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('settings.language.title')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('settings.language.desc')}
                </Typography>
              </Box>

              <ToggleButtonGroup
                size="small"
                exclusive
                value={language}
                aria-label={t('settings.language.title')}
                onChange={(_event, value: AppLanguage | null) => {
                  if (value) onLanguageChange(value);
                }}
              >
                <ToggleButton value="en" sx={{ textTransform: 'none', gap: 0.75, px: 1.5 }}>
                  <TranslateOutlinedIcon sx={{ fontSize: 15 }} />
                  English
                </ToggleButton>
                <ToggleButton value="ru" sx={{ textTransform: 'none', gap: 0.75, px: 1.5 }}>
                  <TranslateOutlinedIcon sx={{ fontSize: 15 }} />
                  Русский
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* AI Mentor Connector (extracted module) */}
      <AiMentorSettingsCard
        aiSettings={aiSettings}
        onAiSettingsUpdated={onAiSettingsUpdated}
      />

      {/* Capture Engine (Npcap / Dumpcap / TShark) */}
      <Card>
        <CardContent>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1 }}
          >
            <Typography variant="subtitle2">{t('settings.capture.heading')}</Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={
                captureEnvLoading ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />
              }
              disabled={captureEnvLoading}
              onClick={onRecheckCaptureEnv}
            >
              {captureEnvLoading ? t('settings.capture.checking') : t('settings.capture.recheck')}
            </Button>
          </Stack>
          <Divider sx={{ mb: 2 }} />

          <Stack spacing={1.5}>
            {/* Tool readiness rows */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                gap: 1.5
              }}
            >
              {/* Npcap */}
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {t('settings.capture.npcap')}
                  </Typography>
                  <Chip
                    size="small"
                    icon={
                      captureEnv?.npcap.installed ? (
                        <CheckCircleOutlineIcon sx={{ fontSize: 14 }} />
                      ) : (
                        <ErrorOutlineIcon sx={{ fontSize: 14 }} />
                      )
                    }
                    label={
                      captureEnv?.npcap.running
                        ? t('settings.capture.running')
                        : captureEnv?.npcap.installed
                          ? captureEnv.npcap.serviceStatus
                          : t('settings.capture.missing')
                    }
                    color={captureEnv?.npcap.installed ? 'success' : 'error'}
                    variant="outlined"
                    sx={{ height: 22 }}
                  />
                </Stack>
                <Typography variant="caption" color="text.secondary" noWrap display="block">
                  {captureEnv?.npcap.driverDirExists ? 'C:\\Windows\\System32\\Npcap' : '—'}
                </Typography>
              </Box>

              {/* TShark */}
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {t('settings.capture.tshark')}
                  </Typography>
                  <Chip
                    size="small"
                    icon={
                      captureEnv?.tshark.found ? (
                        <CheckCircleOutlineIcon sx={{ fontSize: 14 }} />
                      ) : (
                        <ErrorOutlineIcon sx={{ fontSize: 14 }} />
                      )
                    }
                    label={
                      captureEnv?.tshark.found
                        ? captureEnv.tshark.version
                          ? `v${captureEnv.tshark.version}`
                          : t('settings.capture.ready')
                        : t('settings.capture.missing')
                    }
                    color={captureEnv?.tshark.found ? 'success' : 'error'}
                    variant="outlined"
                    sx={{ height: 22 }}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  display="block"
                  title={captureEnv?.tshark.path ?? ''}
                >
                  {captureEnv?.tshark.path ?? '—'}
                </Typography>
              </Box>

              {/* Dumpcap */}
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {t('settings.capture.dumpcap')}
                  </Typography>
                  <Chip
                    size="small"
                    icon={
                      captureEnv?.dumpcap.found ? (
                        <CheckCircleOutlineIcon sx={{ fontSize: 14 }} />
                      ) : (
                        <ErrorOutlineIcon sx={{ fontSize: 14 }} />
                      )
                    }
                    label={
                      captureEnv?.dumpcap.found
                        ? captureEnv.dumpcap.version
                          ? `v${captureEnv.dumpcap.version}`
                          : t('settings.capture.ready')
                        : t('settings.capture.missing')
                    }
                    color={captureEnv?.dumpcap.found ? 'success' : 'warning'}
                    variant="outlined"
                    sx={{ height: 22 }}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  display="block"
                  title={captureEnv?.dumpcap.path ?? ''}
                >
                  {captureEnv?.dumpcap.path ?? '—'}
                </Typography>
              </Box>
            </Box>

            <Divider />

            {/* Custom Wireshark path override */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <TextField
                size="small"
                fullWidth
                label={t('settings.capture.pathLabel')}
                placeholder={t('settings.capture.pathPlaceholder')}
                value={pathDraft}
                onChange={(event) => setPathDraft(event.target.value)}
              />
              <Button
                size="small"
                variant="contained"
                onClick={() => onSaveWiresharkPath(pathDraft)}
                sx={{ flexShrink: 0 }}
              >
                {t('settings.capture.savePath')}
              </Button>
              {wiresharkPath && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    setPathDraft('');
                    onSaveWiresharkPath('');
                  }}
                  sx={{ flexShrink: 0 }}
                >
                  {t('settings.capture.resetPath')}
                </Button>
              )}
            </Stack>

            {/* In-memory packet buffer cap */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={1.5}
            >
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('settings.capture.bufferLabel')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('settings.capture.bufferDesc')}
                </Typography>
              </Box>

              <Stack direction="row" spacing={1} alignItems="center">
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <Select
                    value={bufferDraft}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setBufferDraft(next);
                      onSaveMaxPacketBuffer(next);
                    }}
                  >
                    {BUFFER_PRESETS.map((preset) => (
                      <MenuItem key={preset} value={preset}>
                        {preset.toLocaleString()}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            </Stack>

            <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
              <Typography variant="caption">{t('settings.capture.guidance')}</Typography>
            </Alert>
          </Stack>
        </CardContent>
      </Card>

      {/* Navigation Shell */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('settings.shell.heading')}
          </Typography>
          <Divider sx={{ mb: 1.5 }} />

          <FormControlLabel
            control={<Switch checked={sidebarCollapsed} onChange={onToggleSidebar} />}
            label={
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('settings.shell.compactTitle')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('settings.shell.compactDesc')}
                </Typography>
              </Box>
            }
          />
        </CardContent>
      </Card>

      {/* Relocated Application Self-Test Diagnostics */}
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
          {t('settings.diagnostics.heading')}
        </Typography>
        <DiagnosticsView
          system={system}
          runtime={runtime}
          diagnostics={diagnostics}
          loadedReport={loadedReport}
          running={runningDiagnostics}
          busy={busyDiagnostics}
          banner={banner}
          onDismissBanner={onDismissBanner}
          onRefreshSystem={onRefreshSystem}
          onRunDiagnostics={onRunDiagnostics}
          onSaveReport={onSaveReport}
          onLoadReport={onLoadReport}
          onCloseReport={onCloseReport}
        />
      </Box>

      {/* About */}
      <Card>
        <CardContent>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('settings.about.heading')}
          </Typography>
          <Divider sx={{ mb: 1.5 }} />
          <Stack spacing={0.5}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {APP_NAME} v{runtime?.applicationVersion || APP_VERSION} — {t('app.subtitle')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t('settings.about.meta', {
                electron: runtime?.electronVersion ?? '—',
                node: runtime?.embeddedNodeVersion ?? '—',
                chromium: runtime?.chromiumVersion ?? '—'
              })}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t('settings.about.mode', { mode: runtime?.executionMode ?? '—' })}
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
