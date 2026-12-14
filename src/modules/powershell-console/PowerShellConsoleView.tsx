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
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ReplayIcon from '@mui/icons-material/Replay';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import { useI18n } from '../../renderer/i18n';
import type {
  ConsoleEnvironmentStatus,
  ConsoleHistoryRecord,
  ConsolePrefillPayload,
  ConsoleRunStatus,
  ConsoleShellType,
  ConsoleStreamEvent
} from '../../shared/consoleTypes';
import { assessCommandRisk } from '../../shared/consoleUtils';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

interface TerminalLine {
  id: string;
  kind: 'meta' | 'stdout' | 'stderr' | 'exit';
  text: string;
  timestamp: string;
}

const QUICK_PRESETS: Array<{ label: string; command: string; shell: ConsoleShellType }> = [
  { label: 'Get-NetAdapter', command: 'Get-NetAdapter | Format-Table -AutoSize', shell: 'powershell' },
  { label: 'Get-NetIPConfiguration', command: 'Get-NetIPConfiguration', shell: 'powershell' },
  { label: 'Get-DnsClientCache', command: 'Get-DnsClientCache | Select-Object -First 25 Entry, Data, TimeToLive | Format-Table -AutoSize', shell: 'powershell' },
  { label: 'Get-NetTCPConnection', command: 'Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess | Sort-Object LocalPort | Format-Table -AutoSize', shell: 'powershell' },
  { label: 'ipconfig /all', command: 'ipconfig /all', shell: 'cmd' },
  { label: 'route print', command: 'route print -4', shell: 'cmd' }
];

function statusChipColor(
  status: ConsoleRunStatus
): 'success' | 'error' | 'warning' | 'info' | 'secondary' {
  if (status === 'completed') return 'success';
  if (status === 'elevated-external') return 'secondary';
  if (status === 'cancelled' || status === 'timeout') return 'warning';
  return 'error';
}

export interface PowerShellConsoleViewProps {
  prefill?: ConsolePrefillPayload | null;
  onConsumePrefill?: () => void;
  onOpenKnowledgeBase?: () => void;
  onAskMentor?: (prompt: string) => void;
}

export function PowerShellConsoleView({
  prefill,
  onConsumePrefill,
  onOpenKnowledgeBase,
  onAskMentor
}: PowerShellConsoleViewProps) {
  const { language, t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [envStatus, setEnvStatus] = useState<ConsoleEnvironmentStatus | null>(null);
  const [command, setCommand] = useState('');
  const [shell, setShell] = useState<ConsoleShellType>('powershell');
  const [timeoutSec, setTimeoutSec] = useState<number>(60);
  const [cwd, setCwd] = useState<string>('');
  const [sourceMeta, setSourceMeta] = useState<{ title?: string; knowledgeId?: string } | null>(null);

  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [copiedOutput, setCopiedOutput] = useState(false);

  const [history, setHistory] = useState<ConsoleHistoryRecord[]>([]);
  const [historyFilter, setHistoryFilter] = useState('');
  const [historyNavIdx, setHistoryNavIdx] = useState(-1);

  const [banner, setBanner] = useState<{ severity: 'success' | 'info' | 'warning' | 'error'; text: string } | null>(
    null
  );
  const [confirmMode, setConfirmMode] = useState<'normal' | 'admin' | null>(null);

  const outputRef = useRef<HTMLDivElement | null>(null);

  const loadInitial = useCallback(async () => {
    if (!api) return;
    try {
      const [status, hist] = await Promise.all([
        api.getConsoleStatus(),
        api.listConsoleHistory()
      ]);
      setEnvStatus(status);
      setRunning(status.running);
      setCwd((prev) => prev || status.defaultCwd);
      setHistory(hist);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  }, [api]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  // Apply prefill payload coming from Knowledge Base ("Open in Console")
  useEffect(() => {
    if (!prefill) return;
    setCommand(prefill.command);
    setShell(prefill.shell);
    setSourceMeta({ title: prefill.sourceTitle, knowledgeId: prefill.knowledgeId });
    setHistoryNavIdx(-1);
    onConsumePrefill?.();
  }, [prefill, onConsumePrefill]);

  // Subscribe to streaming stdout/stderr/exit events
  useEffect(() => {
    if (!api) return;
    const unsubscribe = api.onConsoleOutput((ev: ConsoleStreamEvent) => {
      if (ev.kind === 'exit') {
        const summary = `[exit=${ev.exitCode ?? 'null'} · ${ev.status ?? 'completed'} · ${ev.durationMs ?? 0} ms]`;
        setLines((prev) => [
          ...prev.slice(-1500),
          {
            id: `${ev.runId}-exit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'exit',
            text: summary,
            timestamp: ev.timestamp
          }
        ]);
        setRunning(false);
        return;
      }
      if (!ev.text) return;
      setLines((prev) => [
        ...prev.slice(-1500),
        {
          id: `${ev.runId}-${ev.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: ev.kind,
          text: ev.text ?? '',
          timestamp: ev.timestamp
        }
      ]);
    });
    return () => unsubscribe();
  }, [api]);

  useEffect(() => {
    if (!autoScroll || !outputRef.current) return;
    outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [lines, autoScroll]);

  const risk = useMemo(() => assessCommandRisk(command), [command]);

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (h) =>
        h.command.toLowerCase().includes(q) ||
        h.sourceTitle.toLowerCase().includes(q) ||
        h.status.toLowerCase().includes(q)
    );
  }, [history, historyFilter]);

  const executeNormal = useCallback(
    async (overrideCmd?: string, overrideShell?: ConsoleShellType, overrideSource?: { title?: string; knowledgeId?: string }) => {
      if (!api) return;
      const cmdToRun = (overrideCmd ?? command).trim();
      if (!cmdToRun) return;
      setBanner(null);
      setRunning(true);
      try {
        const res = await api.runConsoleCommand({
          command: cmdToRun,
          shell: overrideShell ?? shell,
          cwd: cwd.trim() || undefined,
          timeoutSec,
          sourceTitle: overrideSource?.title ?? sourceMeta?.title,
          knowledgeId: overrideSource?.knowledgeId ?? sourceMeta?.knowledgeId
        });
        if (res.historyEntry) {
          setHistory((prev) => [res.historyEntry!, ...prev.filter((x) => x.id !== res.historyEntry!.id)]);
        } else {
          const hist = await api.listConsoleHistory();
          setHistory(hist);
        }
        if (!res.ok && res.errorMessage && res.status !== 'cancelled') {
          setBanner({ severity: 'warning', text: res.errorMessage });
        }
      } catch (err) {
        setBanner({
          severity: 'error',
          text: err instanceof Error ? err.message : String(err)
        });
      } finally {
        setRunning(false);
      }
    },
    [api, command, shell, cwd, timeoutSec, sourceMeta]
  );

  const executeElevated = useCallback(async () => {
    if (!api) return;
    const cmdToRun = command.trim();
    if (!cmdToRun) return;
    setBanner(null);
    try {
      const res = await api.runConsoleElevated({
        command: cmdToRun,
        shell,
        cwd: cwd.trim() || undefined,
        sourceTitle: sourceMeta?.title,
        knowledgeId: sourceMeta?.knowledgeId
      });
      if (res.historyEntry) {
        setHistory((prev) => [res.historyEntry!, ...prev.filter((x) => x.id !== res.historyEntry!.id)]);
      }
      if (res.ok) {
        setBanner({ severity: 'success', text: t('console.adminLaunched') });
      } else if (res.status === 'cancelled') {
        setBanner({ severity: 'info', text: t('console.adminCancelled') });
      } else {
        setBanner({ severity: 'error', text: res.errorMessage ?? 'Elevation failed.' });
      }
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  }, [api, command, shell, cwd, sourceMeta, t]);

  const handleRunClick = () => {
    if (!command.trim() || running) return;
    if (risk.level === 'high-risk') {
      setConfirmMode('normal');
      return;
    }
    void executeNormal();
  };

  const handleAdminClick = () => {
    if (!command.trim()) return;
    if (risk.level === 'high-risk') {
      setConfirmMode('admin');
      return;
    }
    void executeElevated();
  };

  const handleStop = async () => {
    if (!api) return;
    try {
      await api.stopConsoleCommand();
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const handleCopyOutput = async () => {
    const joined = lines.map((l) => l.text).join('');
    if (!joined) return;
    try {
      await navigator.clipboard.writeText(joined);
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleClearHistory = async () => {
    if (!api) return;
    try {
      await api.clearConsoleHistory();
      setHistory([]);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunClick();
      return;
    }
    if (!command.includes('\n') && history.length > 0) {
      if (e.key === 'ArrowUp') {
        const nextIdx = Math.min(history.length - 1, historyNavIdx + 1);
        setHistoryNavIdx(nextIdx);
        setCommand(history[nextIdx].command);
        setShell(history[nextIdx].shell);
        e.preventDefault();
      } else if (e.key === 'ArrowDown' && historyNavIdx >= 0) {
        const nextIdx = historyNavIdx - 1;
        setHistoryNavIdx(nextIdx);
        setCommand(nextIdx >= 0 ? history[nextIdx].command : '');
        e.preventDefault();
      }
    }
  };

  const riskReasons = language === 'ru' ? risk.reasonsRu : risk.reasonsEn;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        gap: 1.5
      }}
    >
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <TerminalOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {t('console.title')}
            </Typography>
            <Chip
              size="small"
              icon={<AdminPanelSettingsOutlinedIcon sx={{ fontSize: 15 }} />}
              color={envStatus?.isElevated ? 'secondary' : 'default'}
              variant={envStatus?.isElevated ? 'filled' : 'outlined'}
              label={
                envStatus?.isElevated ? t('console.badge.admin') : t('console.badge.standard')
              }
            />
            {envStatus?.powershellVersion && (
              <Chip
                size="small"
                variant="outlined"
                label={`PS ${envStatus.powershellVersion}`}
                sx={{ fontFamily: MONO_FONT, fontSize: '0.72rem' }}
              />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('console.subtitle')}
          </Typography>
        </Box>

        {onOpenKnowledgeBase && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<MenuBookOutlinedIcon fontSize="small" />}
            onClick={onOpenKnowledgeBase}
          >
            {t('console.openKb')}
          </Button>
        )}
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Main Split: Left (Controls + Editor + Output) & Right (History) */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 330px' },
          gap: 1.5
        }}
      >
        {/* Left Workspace */}
        <Stack spacing={1.5} sx={{ minHeight: 0, minWidth: 0 }}>
          {/* Command Composer Card */}
          <Card sx={{ flexShrink: 0 }}>
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack spacing={1.25}>
                {/* Shell / Timeout / CWD */}
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1}
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                >
                  <FormControl size="small" sx={{ minWidth: 135 }}>
                    <InputLabel>{t('console.shell')}</InputLabel>
                    <Select
                      label={t('console.shell')}
                      value={shell}
                      onChange={(e) => setShell(e.target.value as ConsoleShellType)}
                      disabled={running}
                    >
                      <MenuItem value="powershell">PowerShell</MenuItem>
                      <MenuItem value="cmd">CMD</MenuItem>
                    </Select>
                  </FormControl>

                  <FormControl size="small" sx={{ minWidth: 110 }}>
                    <InputLabel>{t('console.timeout')}</InputLabel>
                    <Select
                      label={t('console.timeout')}
                      value={timeoutSec}
                      onChange={(e) => setTimeoutSec(Number(e.target.value))}
                      disabled={running}
                    >
                      <MenuItem value={30}>30 s</MenuItem>
                      <MenuItem value={60}>60 s</MenuItem>
                      <MenuItem value={180}>180 s</MenuItem>
                    </Select>
                  </FormControl>

                  <TextField
                    size="small"
                    label={t('console.cwd')}
                    value={cwd}
                    onChange={(e) => setCwd(e.target.value)}
                    disabled={running}
                    sx={{ flex: 1 }}
                    InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.8rem' } }}
                  />
                </Stack>

                {/* Quick Presets */}
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                    {t('console.quickPresets')}:
                  </Typography>
                  {QUICK_PRESETS.map((preset) => (
                    <Chip
                      key={preset.label}
                      size="small"
                      clickable
                      variant="outlined"
                      label={preset.label}
                      sx={{ fontFamily: MONO_FONT, fontSize: '0.73rem' }}
                      onClick={() => {
                        setCommand(preset.command);
                        setShell(preset.shell);
                        setSourceMeta(null);
                      }}
                    />
                  ))}
                </Stack>

                {sourceMeta?.title && (
                  <Chip
                    size="small"
                    color="secondary"
                    variant="outlined"
                    label={t('console.fromKb', { title: sourceMeta.title })}
                    onDelete={() => setSourceMeta(null)}
                    sx={{ alignSelf: 'flex-start' }}
                  />
                )}

                {/* Command Input */}
                <TextField
                  multiline
                  minRows={2}
                  maxRows={5}
                  fullWidth
                  value={command}
                  onChange={(e) => {
                    setCommand(e.target.value);
                    setHistoryNavIdx(-1);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('console.commandPlaceholder')}
                  InputProps={{
                    sx: {
                      fontFamily: MONO_FONT,
                      fontSize: '0.86rem'
                    }
                  }}
                />

                {/* Risk / Admin Guidance */}
                {risk.level !== 'safe' && (
                  <Alert severity={risk.level === 'high-risk' ? 'error' : 'warning'} sx={{ py: 0.25 }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                      {risk.level === 'high-risk'
                        ? t('console.risk.highTitle')
                        : t('console.risk.cautionTitle')}
                    </Typography>
                    {riskReasons.map((r, idx) => (
                      <Typography key={idx} variant="caption" sx={{ display: 'block' }}>
                        • {r}
                      </Typography>
                    ))}
                    {risk.requiresAdminHint && !envStatus?.isElevated && (
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.35, fontWeight: 600 }}>
                        {t('console.risk.adminHint')}
                      </Typography>
                    )}
                  </Alert>
                )}

                {/* Action Row */}
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  spacing={1}
                >
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<PlayArrowRoundedIcon />}
                      disabled={running || !command.trim()}
                      onClick={handleRunClick}
                    >
                      {running ? t('console.running') : t('console.run')}
                    </Button>

                    {running && (
                      <Button
                        variant="contained"
                        color="error"
                        size="small"
                        startIcon={<StopRoundedIcon />}
                        onClick={() => void handleStop()}
                      >
                        {t('console.stop')}
                      </Button>
                    )}

                    <Button
                      variant="outlined"
                      color="secondary"
                      size="small"
                      startIcon={<AdminPanelSettingsOutlinedIcon fontSize="small" />}
                      disabled={!command.trim()}
                      onClick={handleAdminClick}
                    >
                      {t('console.runAdmin')}
                    </Button>

                    <Button
                      variant="text"
                      size="small"
                      disabled={!command || running}
                      onClick={() => {
                        setCommand('');
                        setSourceMeta(null);
                      }}
                    >
                      {t('console.clearInput')}
                    </Button>
                  </Stack>

                  <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO_FONT }}>
                    {t('console.shortcutHint')}
                  </Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          {/* Terminal Output Panel */}
          <Card sx={{ flex: 1, minHeight: 220, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ px: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {t('console.outputTitle')}
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={autoScroll}
                      onChange={(e) => setAutoScroll(e.target.checked)}
                    />
                  }
                  label={<Typography variant="caption">{t('console.autoScroll')}</Typography>}
                  sx={{ mr: 0.5 }}
                />
                {onAskMentor && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    startIcon={<SmartToyOutlinedIcon fontSize="small" />}
                    disabled={lines.length === 0 || running}
                    onClick={() => {
                      const snippet = lines
                        .map((l) => l.text)
                        .join('\n')
                        .slice(-5500);
                      const cmdPart = command.trim() ? `Команда (${shell}):\n\`\`\`${shell}\n${command.trim()}\n\`\`\`\n\n` : '';
                      onAskMentor(
                        `${cmdPart}Разбери этот вывод консоли простыми словами — что здесь важно для сетевого инженера, есть ли ошибки/аномалии и на какие поля смотреть:\n\`\`\`text\n${snippet}\n\`\`\``
                      );
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    {t('console.askMentor')}
                  </Button>
                )}
                <Button
                  size="small"
                  variant="text"
                  startIcon={copiedOutput ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                  disabled={lines.length === 0}
                  onClick={() => void handleCopyOutput()}
                >
                  {copiedOutput ? t('console.copiedOutput') : t('console.copyOutput')}
                </Button>
                <Button
                  size="small"
                  variant="text"
                  startIcon={<DeleteSweepOutlinedIcon fontSize="small" />}
                  disabled={lines.length === 0}
                  onClick={() => setLines([])}
                >
                  {t('console.clearOutput')}
                </Button>
              </Stack>
            </Stack>

            <Box
              ref={outputRef}
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                p: 1.5,
                bgcolor: '#0b1020',
                color: '#e6edf7',
                fontFamily: MONO_FONT,
                fontSize: '0.8rem',
                lineHeight: 1.5
              }}
            >
              {lines.length === 0 ? (
                <Typography variant="caption" sx={{ color: '#8a9bb8', fontFamily: MONO_FONT }}>
                  {t('console.outputEmpty')}
                </Typography>
              ) : (
                lines.map((line) => (
                  <Box
                    key={line.id}
                    component={line.kind === 'meta' || line.kind === 'exit' ? 'div' : 'span'}
                    sx={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      color:
                        line.kind === 'stderr'
                          ? '#ff7a90'
                          : line.kind === 'meta'
                            ? '#56c2ff'
                            : line.kind === 'exit'
                              ? '#c892ff'
                              : '#e6edf7',
                      fontWeight: line.kind === 'meta' ? 700 : 400,
                      mt: line.kind === 'meta' ? 1 : 0,
                      mb: line.kind === 'exit' ? 1 : 0
                    }}
                  >
                    {line.text}
                  </Box>
                ))
              )}
            </Box>
          </Card>
        </Stack>

        {/* Right History Sidebar */}
        <Card sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {t('console.historyTitle')} ({history.length})
            </Typography>
            <Button
              size="small"
              color="inherit"
              disabled={history.length === 0}
              onClick={() => void handleClearHistory()}
            >
              {t('console.historyClear')}
            </Button>
          </Stack>

          <Box sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}>
            <TextField
              size="small"
              fullWidth
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              placeholder={t('console.historySearch')}
            />
          </Box>

          <Box sx={{ flex: 1, overflowY: 'auto' }}>
            {filteredHistory.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2.5, textAlign: 'center' }}>
                {t('console.historyEmpty')}
              </Typography>
            ) : (
              <List dense disablePadding>
                {filteredHistory.map((item) => (
                  <Box key={item.id} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <ListItemButton
                      onClick={() => {
                        setCommand(item.command);
                        setShell(item.shell);
                        if (item.sourceTitle) {
                          setSourceMeta({ title: item.sourceTitle, knowledgeId: item.knowledgeId });
                        } else {
                          setSourceMeta(null);
                        }
                      }}
                      sx={{ alignItems: 'flex-start', py: 1, px: 1.25 }}
                    >
                      <ListItemText
                        primary={
                          <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="space-between">
                            <Typography
                              variant="caption"
                              sx={{
                                fontFamily: MONO_FONT,
                                fontWeight: 600,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                flex: 1
                              }}
                              title={item.command}
                            >
                              {item.command}
                            </Typography>
                            <Tooltip title={t('console.historyRerun')}>
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={running}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCommand(item.command);
                                    setShell(item.shell);
                                    const r = assessCommandRisk(item.command);
                                    if (r.level === 'high-risk') {
                                      setConfirmMode('normal');
                                    } else {
                                      void executeNormal(item.command, item.shell, {
                                        title: item.sourceTitle || undefined,
                                        knowledgeId: item.knowledgeId || undefined
                                      });
                                    }
                                  }}
                                >
                                  <ReplayIcon sx={{ fontSize: 15 }} />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </Stack>
                        }
                        secondary={
                          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.4 }}>
                            <Chip
                              size="small"
                              color={statusChipColor(item.status)}
                              label={t(`console.status.${item.status}`)}
                              sx={{ height: 18, fontSize: '0.66rem' }}
                            />
                            <Chip
                              size="small"
                              variant="outlined"
                              label={item.shell.toUpperCase()}
                              sx={{ height: 18, fontSize: '0.64rem', fontFamily: MONO_FONT }}
                            />
                            {item.elevated && (
                              <Chip
                                size="small"
                                color="secondary"
                                variant="outlined"
                                label="ADMIN"
                                sx={{ height: 18, fontSize: '0.62rem' }}
                              />
                            )}
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                              {item.durationMs} ms
                            </Typography>
                          </Stack>
                        }
                      />
                    </ListItemButton>
                  </Box>
                ))}
              </List>
            )}
          </Box>
        </Card>
      </Box>

      {/* High-Risk Confirmation Dialog */}
      <Dialog
        open={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{t('console.confirm.title')}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <Typography variant="body2">{t('console.confirm.desc')}</Typography>
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.5,
                borderRadius: 1,
                bgcolor: 'action.hover',
                fontFamily: MONO_FONT,
                fontSize: '0.82rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}
            >
              {command}
            </Box>
            {riskReasons.length > 0 && (
              <>
                <Divider />
                <Stack spacing={0.4}>
                  {riskReasons.map((r, i) => (
                    <Typography key={i} variant="caption" color="error.main">
                      • {r}
                    </Typography>
                  ))}
                </Stack>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmMode(null)}>{t('console.confirm.cancel')}</Button>
          <Button
            variant="contained"
            color={confirmMode === 'admin' ? 'secondary' : 'error'}
            onClick={() => {
              const mode = confirmMode;
              setConfirmMode(null);
              if (mode === 'admin') {
                void executeElevated();
              } else {
                void executeNormal();
              }
            }}
          >
            {confirmMode === 'admin'
              ? t('console.confirm.proceedAdmin')
              : t('console.confirm.proceed')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
