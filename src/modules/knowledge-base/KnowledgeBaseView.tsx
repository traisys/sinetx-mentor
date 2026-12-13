import { useCallback, useEffect, useMemo, useState } from 'react';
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
  IconButton,
  InputAdornment,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import UploadOutlinedIcon from '@mui/icons-material/UploadOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import { useI18n } from '../../renderer/i18n';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import type {
  KnowledgeCategory,
  KnowledgeEntryRecord,
  KnowledgeRiskLevel,
  KnowledgeShell
} from '../../shared/knowledgeTypes';
import {
  VALID_KNOWLEDGE_CATEGORIES,
  VALID_KNOWLEDGE_RISKS,
  VALID_KNOWLEDGE_SHELLS,
  filterKnowledgeEntries,
  renderCommandTemplate
} from '../../shared/knowledgeUtils';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

function riskChipColor(risk: KnowledgeRiskLevel): 'success' | 'warning' | 'error' {
  if (risk === 'read-only') return 'success';
  if (risk === 'fix') return 'warning';
  return 'error';
}

function shellLabel(shell: KnowledgeShell): string {
  if (shell === 'powershell') return 'PowerShell';
  if (shell === 'cmd') return 'CMD';
  return 'TShark';
}

export interface KnowledgeBaseViewProps {
  onOpenInConsole?: (payload: ConsolePrefillPayload) => void;
}

export function KnowledgeBaseView({ onOpenInConsole }: KnowledgeBaseViewProps) {
  const { language, t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [entries, setEntries] = useState<KnowledgeEntryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [banner, setBanner] = useState<{ severity: 'success' | 'info' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | KnowledgeCategory>('ALL');
  const [riskLevel, setRiskLevel] = useState<'ALL' | KnowledgeRiskLevel>('ALL');
  const [shell, setShell] = useState<'ALL' | KnowledgeShell>('ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyCustom, setOnlyCustom] = useState(false);

  // Live command parameter values per selected entry
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add/Edit Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    titleEn: '',
    titleRu: '',
    category: 'interfaces-ip' as KnowledgeCategory,
    shell: 'powershell' as KnowledgeShell,
    riskLevel: 'read-only' as KnowledgeRiskLevel,
    commandTemplate: '',
    summary: '',
    source: '',
    howToRead: '',
    tags: ''
  });

  const loadEntries = useCallback(async () => {
    if (!api) return;
    try {
      const list = await api.listKnowledgeEntries();
      setEntries(list);
      setSelectedId((cur) => (cur && list.some((e) => e.id === cur) ? cur : list[0]?.id ?? ''));
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  }, [api, t]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const filtered = useMemo(
    () =>
      filterKnowledgeEntries(entries, {
        query,
        category,
        riskLevel,
        shell,
        onlyFavorites,
        onlyCustom,
        language
      }),
    [entries, query, category, riskLevel, shell, onlyFavorites, onlyCustom, language]
  );

  const activeEntry = useMemo(
    () => filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    if (!activeEntry) return;
    const defaults: Record<string, string> = {};
    for (const p of activeEntry.params) {
      defaults[p.key] = p.defaultValue;
    }
    setParamValues(defaults);
  }, [activeEntry?.id]);

  const renderedCommand = useMemo(() => {
    if (!activeEntry) return '';
    return renderCommandTemplate(activeEntry.commandTemplate, paramValues, activeEntry.params);
  }, [activeEntry, paramValues]);

  const getTitle = (e: KnowledgeEntryRecord) => (language === 'ru' ? e.titleRu || e.titleEn : e.titleEn);
  const getSummary = (e: KnowledgeEntryRecord) =>
    language === 'ru' ? e.summaryRu || e.summaryEn : e.summaryEn;
  const getSource = (e: KnowledgeEntryRecord) =>
    language === 'ru'
      ? e.whereDataComesFromRu || e.whereDataComesFromEn
      : e.whereDataComesFromEn;
  const getHowToRead = (e: KnowledgeEntryRecord) =>
    language === 'ru' ? e.howToReadRu || e.howToReadEn : e.howToReadEn;

  const handleToggleFavorite = async (id: string) => {
    if (!api) return;
    try {
      const res = await api.toggleKnowledgeFavorite(id);
      setEntries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isFavorite: res.isFavorite } : item))
      );
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleCopyCommand = async () => {
    if (!activeEntry || !renderedCommand) return;
    try {
      await navigator.clipboard.writeText(renderedCommand);
      setCopiedId(activeEntry.id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === activeEntry.id ? null : cur));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const openAddDialog = () => {
    setEditingId(null);
    setForm({
      titleEn: '',
      titleRu: '',
      category: category === 'ALL' ? 'interfaces-ip' : category,
      shell: 'powershell',
      riskLevel: 'read-only',
      commandTemplate: '',
      summary: '',
      source: '',
      howToRead: '',
      tags: ''
    });
    setDialogOpen(true);
  };

  const openEditDialog = (entry: KnowledgeEntryRecord) => {
    setEditingId(entry.id);
    setForm({
      titleEn: entry.titleEn,
      titleRu: entry.titleRu,
      category: entry.category,
      shell: entry.shell,
      riskLevel: entry.riskLevel,
      commandTemplate: entry.commandTemplate,
      summary: language === 'ru' ? entry.summaryRu || entry.summaryEn : entry.summaryEn,
      source: getSource(entry),
      howToRead: getHowToRead(entry),
      tags: entry.tags.join(', ')
    });
    setDialogOpen(true);
  };

  const handleSaveEntry = async () => {
    if (!api || !form.titleEn.trim() || !form.commandTemplate.trim()) return;
    try {
      const saved = await api.upsertKnowledgeEntry({
        id: editingId ?? undefined,
        category: form.category,
        shell: form.shell,
        riskLevel: form.riskLevel,
        titleEn: form.titleEn.trim(),
        titleRu: form.titleRu.trim() || form.titleEn.trim(),
        summaryEn: form.summary.trim(),
        summaryRu: form.summary.trim(),
        whereDataComesFromEn: form.source.trim(),
        whereDataComesFromRu: form.source.trim(),
        howToReadEn: form.howToRead.trim(),
        howToReadRu: form.howToRead.trim(),
        commandTemplate: form.commandTemplate.trim(),
        tags: form.tags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      });
      await loadEntries();
      setSelectedId(saved.id);
      setDialogOpen(false);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!api) return;
    try {
      await api.deleteKnowledgeEntry(id);
      await loadEntries();
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleExport = async () => {
    if (!api) return;
    try {
      const res = await api.exportKnowledgeBase();
      setBanner({ severity: res.ok ? 'success' : 'info', text: res.message });
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleImport = async () => {
    if (!api) return;
    try {
      const res = await api.importKnowledgeBase();
      if (res.canceled) return;
      setBanner({ severity: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) await loadEntries();
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  return (
    <Stack spacing={1.75} sx={{ flex: 1, minHeight: 0, height: '100%' }}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
      >
        <Box>
          <Typography variant="h6">{t('kb.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('kb.subtitle')}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={openAddDialog}>
            {t('kb.addEntry')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<UploadOutlinedIcon fontSize="small" />}
            onClick={() => void handleImport()}
          >
            {t('kb.importJson')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            startIcon={<DownloadOutlinedIcon fontSize="small" />}
            onClick={() => void handleExport()}
          >
            {t('kb.exportJson')}
          </Button>
        </Stack>
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack spacing={1.1}>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                clickable
                color={category === 'ALL' ? 'primary' : 'default'}
                variant={category === 'ALL' ? 'filled' : 'outlined'}
                label={t('kb.filter.allCategories')}
                onClick={() => setCategory('ALL')}
              />
              {VALID_KNOWLEDGE_CATEGORIES.map((cat) => (
                <Chip
                  key={cat}
                  size="small"
                  clickable
                  color={category === cat ? 'primary' : 'default'}
                  variant={category === cat ? 'filled' : 'outlined'}
                  label={t(`kb.cat.${cat}`)}
                  onClick={() => setCategory(cat)}
                />
              ))}
            </Stack>

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', md: 'center' }}
            >
              <TextField
                size="small"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('kb.searchPlaceholder')}
                sx={{ flex: 1, minWidth: 220 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: query ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setQuery('')}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null
                }}
              />

              <FormControl size="small" sx={{ minWidth: 140 }}>
                <Select
                  value={riskLevel}
                  onChange={(e) => setRiskLevel(e.target.value as 'ALL' | KnowledgeRiskLevel)}
                >
                  <MenuItem value="ALL">{t('kb.filter.allRisks')}</MenuItem>
                  {VALID_KNOWLEDGE_RISKS.map((r) => (
                    <MenuItem key={r} value={r}>
                      {t(`kb.risk.${r}`)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 125 }}>
                <Select
                  value={shell}
                  onChange={(e) => setShell(e.target.value as 'ALL' | KnowledgeShell)}
                >
                  <MenuItem value="ALL">{t('kb.filter.allShells')}</MenuItem>
                  {VALID_KNOWLEDGE_SHELLS.map((sh) => (
                    <MenuItem key={sh} value={sh}>
                      {shellLabel(sh)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Chip
                size="small"
                clickable
                icon={onlyFavorites ? <StarIcon sx={{ fontSize: 15 }} /> : <StarBorderIcon sx={{ fontSize: 15 }} />}
                color={onlyFavorites ? 'warning' : 'default'}
                variant={onlyFavorites ? 'filled' : 'outlined'}
                label={t('kb.filter.favoritesOnly')}
                onClick={() => setOnlyFavorites((v) => !v)}
              />

              <Chip
                size="small"
                clickable
                color={onlyCustom ? 'secondary' : 'default'}
                variant={onlyCustom ? 'filled' : 'outlined'}
                label={t('kb.filter.customOnly')}
                onClick={() => setOnlyCustom((v) => !v)}
              />

              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO_FONT, whiteSpace: 'nowrap' }}>
                {t('kb.countLabel', { shown: filtered.length, total: entries.length })}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* 2-Pane Split: Left Command List + Right Detail & Parameter Builder */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '360px minmax(0, 1fr)' },
          gap: 1.75
        }}
      >
        {/* Left List */}
        <Card sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <Box sx={{ flex: 1, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                {t('kb.empty')}
              </Typography>
            ) : (
              <List dense disablePadding>
                {filtered.map((entry) => {
                  const selected = activeEntry?.id === entry.id;
                  return (
                    <ListItemButton
                      key={entry.id}
                      selected={selected}
                      onClick={() => setSelectedId(entry.id)}
                      sx={{
                        py: 1,
                        px: 1.5,
                        borderBottom: 1,
                        borderColor: 'divider',
                        borderLeft: '3px solid',
                        borderLeftColor: selected ? 'secondary.main' : 'transparent',
                        alignItems: 'flex-start'
                      }}
                    >
                      <ListItemText
                        primary={
                          <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="space-between">
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: selected ? 700 : 600,
                                color: selected ? 'primary.main' : 'text.primary',
                                flex: 1
                              }}
                            >
                              {getTitle(entry)}
                            </Typography>
                            {entry.isFavorite && (
                              <StarIcon sx={{ fontSize: 15, color: 'warning.main', flexShrink: 0 }} />
                            )}
                          </Stack>
                        }
                        secondary={
                          <Stack spacing={0.5} sx={{ mt: 0.4 }}>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                fontFamily: MONO_FONT,
                                display: 'block',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {entry.commandTemplate}
                            </Typography>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              <Chip
                                size="small"
                                variant="outlined"
                                label={shellLabel(entry.shell)}
                                sx={{ height: 18, fontSize: '0.66rem', fontFamily: MONO_FONT }}
                              />
                              <Chip
                                size="small"
                                variant="outlined"
                                color={riskChipColor(entry.riskLevel)}
                                label={t(`kb.risk.${entry.riskLevel}`)}
                                sx={{ height: 18, fontSize: '0.66rem' }}
                              />
                              {!entry.isBuiltIn && (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  label={t('kb.badge.custom')}
                                  sx={{ height: 18, fontSize: '0.66rem' }}
                                />
                              )}
                            </Stack>
                          </Stack>
                        }
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Box>
        </Card>

        {/* Right Detail & Live Command Builder */}
        <Card sx={{ minHeight: 0, overflowY: 'auto' }}>
          {activeEntry ? (
            <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
              <Stack spacing={2}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                  <Box>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                      <Chip size="small" variant="outlined" label={t(`kb.cat.${activeEntry.category}`)} />
                      <Chip
                        size="small"
                        variant="outlined"
                        color="primary"
                        label={shellLabel(activeEntry.shell)}
                        sx={{ fontFamily: MONO_FONT }}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        color={riskChipColor(activeEntry.riskLevel)}
                        label={t(`kb.risk.${activeEntry.riskLevel}`)}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        color={activeEntry.isBuiltIn ? 'default' : 'secondary'}
                        label={activeEntry.isBuiltIn ? t('kb.badge.builtIn') : t('kb.badge.custom')}
                      />
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {getTitle(activeEntry)}
                    </Typography>
                  </Box>

                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Tooltip title={t('kb.filter.favoritesOnly')}>
                      <IconButton
                        size="small"
                        onClick={() => void handleToggleFavorite(activeEntry.id)}
                      >
                        {activeEntry.isFavorite ? (
                          <StarIcon color="warning" />
                        ) : (
                          <StarBorderIcon />
                        )}
                      </IconButton>
                    </Tooltip>
                    {!activeEntry.isBuiltIn && (
                      <>
                        <IconButton size="small" onClick={() => openEditDialog(activeEntry)}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => void handleDeleteEntry(activeEntry.id)}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </Stack>
                </Stack>

                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                  {getSummary(activeEntry)}
                </Typography>

                {/* Interactive Parameter Inputs */}
                {activeEntry.params.length > 0 && (
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      border: 1,
                      borderColor: 'divider'
                    }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 700, display: 'block', mb: 1 }}
                    >
                      {t('kb.section.params')}
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} flexWrap="wrap" useFlexGap>
                      {activeEntry.params.map((p) => (
                        <TextField
                          key={p.key}
                          size="small"
                          label={language === 'ru' ? p.labelRu || p.labelEn : p.labelEn}
                          value={paramValues[p.key] ?? ''}
                          onChange={(e) =>
                            setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }))
                          }
                          placeholder={p.defaultValue}
                          sx={{ minWidth: 180, flex: 1 }}
                          InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.82rem' } }}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}

                {/* Ready-to-copy Command Box */}
                <Box
                  sx={{
                    borderRadius: 1.5,
                    border: 1,
                    borderColor: 'primary.main',
                    bgcolor: 'action.hover',
                    overflow: 'hidden'
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ px: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider' }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700, fontFamily: MONO_FONT }}>
                      {shellLabel(activeEntry.shell)}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      {onOpenInConsole && (
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          startIcon={<TerminalOutlinedIcon fontSize="small" />}
                          onClick={() =>
                            onOpenInConsole({
                              command: renderedCommand,
                              shell: activeEntry.shell === 'cmd' ? 'cmd' : 'powershell',
                              sourceTitle: getTitle(activeEntry),
                              knowledgeId: activeEntry.id
                            })
                          }
                        >
                          {t('kb.openInConsole')}
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={
                          copiedId === activeEntry.id ? (
                            <CheckIcon fontSize="small" />
                          ) : (
                            <ContentCopyIcon fontSize="small" />
                          )
                        }
                        onClick={() => void handleCopyCommand()}
                      >
                        {copiedId === activeEntry.id ? t('kb.copied') : t('kb.copyCommand')}
                      </Button>
                    </Stack>
                  </Stack>
                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      p: 1.5,
                      fontFamily: MONO_FONT,
                      fontSize: '0.84rem',
                      overflowX: 'auto',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}
                  >
                    {renderedCommand}
                  </Box>
                </Box>

                <Divider />

                {/* Educational Context: Data Source & How to Read */}
                <Stack spacing={1.5}>
                  {getSource(activeEntry) && (
                    <Box>
                      <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700, display: 'block', mb: 0.35 }}>
                        {t('kb.section.source').toUpperCase()}
                      </Typography>
                      <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                        {getSource(activeEntry)}
                      </Typography>
                    </Box>
                  )}

                  {getHowToRead(activeEntry) && (
                    <Box>
                      <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 700, display: 'block', mb: 0.35 }}>
                        {t('kb.section.howToRead').toUpperCase()}
                      </Typography>
                      <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                        {getHowToRead(activeEntry)}
                      </Typography>
                    </Box>
                  )}
                </Stack>

                {/* Tags */}
                {activeEntry.tags.length > 0 && (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {activeEntry.tags.map((tag) => (
                      <Chip
                        key={tag}
                        size="small"
                        clickable
                        variant="outlined"
                        label={`#${tag}`}
                        onClick={() => setQuery(tag)}
                        sx={{ height: 22, fontFamily: MONO_FONT, fontSize: '0.72rem' }}
                      />
                    ))}
                  </Stack>
                )}
              </Stack>
            </CardContent>
          ) : (
            <CardContent>
              <Typography variant="body2" color="text.secondary">
                {t('kb.empty')}
              </Typography>
            </CardContent>
          )}
        </Card>
      </Box>

      {/* Add / Edit Custom Command Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editingId ? t('kb.dialog.editTitle') : t('kb.dialog.addTitle')}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField
              size="small"
              required
              label={t('kb.dialog.titleEn')}
              value={form.titleEn}
              onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('kb.dialog.titleRu')}
              value={form.titleRu}
              onChange={(e) => setForm((f) => ({ ...f, titleRu: e.target.value }))}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <FormControl size="small" fullWidth>
                <InputLabel>{t('kb.dialog.category')}</InputLabel>
                <Select
                  label={t('kb.dialog.category')}
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as KnowledgeCategory }))
                  }
                >
                  {VALID_KNOWLEDGE_CATEGORIES.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {t(`kb.cat.${cat}`)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>{t('kb.dialog.shell')}</InputLabel>
                <Select
                  label={t('kb.dialog.shell')}
                  value={form.shell}
                  onChange={(e) => setForm((f) => ({ ...f, shell: e.target.value as KnowledgeShell }))}
                >
                  {VALID_KNOWLEDGE_SHELLS.map((sh) => (
                    <MenuItem key={sh} value={sh}>
                      {shellLabel(sh)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>{t('kb.dialog.risk')}</InputLabel>
                <Select
                  label={t('kb.dialog.risk')}
                  value={form.riskLevel}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, riskLevel: e.target.value as KnowledgeRiskLevel }))
                  }
                >
                  {VALID_KNOWLEDGE_RISKS.map((r) => (
                    <MenuItem key={r} value={r}>
                      {t(`kb.risk.${r}`)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
            <TextField
              size="small"
              required
              multiline
              minRows={2}
              label={t('kb.dialog.command')}
              value={form.commandTemplate}
              onChange={(e) => setForm((f) => ({ ...f, commandTemplate: e.target.value }))}
              placeholder="Test-NetConnection -ComputerName <host> -Port <port>"
              InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.82rem' } }}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label={t('kb.dialog.summary')}
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('kb.dialog.source')}
              value={form.source}
              onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('kb.dialog.howToRead')}
              value={form.howToRead}
              onChange={(e) => setForm((f) => ({ ...f, howToRead: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('kb.dialog.tags')}
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('scan.registry.cancel')}</Button>
          <Button
            variant="contained"
            disabled={!form.titleEn.trim() || !form.commandTemplate.trim()}
            onClick={() => void handleSaveEntry()}
          >
            {t('scan.registry.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
