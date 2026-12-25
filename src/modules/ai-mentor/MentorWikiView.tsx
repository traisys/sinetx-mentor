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
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import PsychologyOutlinedIcon from '@mui/icons-material/PsychologyOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { useI18n } from '../../renderer/i18n';
import type {
  MentorChatSessionRecord,
  MentorChatSessionSummary,
  MentorWikiCategory,
  MentorWikiEntry
} from '../../shared/aiTypes';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import type { ResolvedTheme } from '../../shared/types';
import { MentorMarkdown } from './MentorMarkdown';

export type MentorWikiSubTab = 'wiki' | 'history' | 'profile';

export interface MentorWikiViewProps {
  resolvedTheme: ResolvedTheme;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onContinueSession: (session: MentorChatSessionRecord) => void;
  onAskMentorPrompt: (prompt: string) => void;
  controlledSubTab?: MentorWikiSubTab;
  hideHeader?: boolean;
}

type ActiveSubTab = MentorWikiSubTab;
type CategoryFilter = 'all' | 'saved' | 'favorites' | MentorWikiCategory;

export function MentorWikiView({
  resolvedTheme,
  onOpenInConsole,
  onContinueSession,
  onAskMentorPrompt,
  controlledSubTab,
  hideHeader = false
}: MentorWikiViewProps) {
  const { t } = useI18n();
  const [internalSubTab, setInternalSubTab] = useState<ActiveSubTab>('wiki');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = setInternalSubTab;

  // Wiki state
  const [wikiEntries, setWikiEntries] = useState<MentorWikiEntry[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedWikiId, setSelectedWikiId] = useState<string | null>(null);

  // Add/Edit Wiki Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<MentorWikiCategory>('saved');
  const [formSummary, setFormSummary] = useState('');
  const [formConfusedWith, setFormConfusedWith] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formContent, setFormContent] = useState('');

  // History state
  const [sessions, setSessions] = useState<MentorChatSessionSummary[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<MentorChatSessionRecord | null>(null);

  // Feedback banner
  const [banner, setBanner] = useState<{ severity: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    try {
      const [wiki, hist] = await Promise.all([api.listMentorWiki(), api.listMentorHistory()]);
      setWikiEntries(wiki);
      setSessions(hist);
      setSelectedWikiId((cur) => (cur && wiki.some((w) => w.id === cur) ? cur : (wiki[0]?.id ?? null)));
      setSelectedSessionId((cur) =>
        cur && hist.some((s) => s.id === cur) ? cur : (hist[0]?.id ?? null)
      );
    } catch (error) {
      setBanner({ severity: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api || !selectedSessionId) {
      setSelectedSession(null);
      return;
    }
    void api.getMentorHistorySession(selectedSessionId).then(setSelectedSession).catch(() => setSelectedSession(null));
  }, [selectedSessionId]);

  const filteredWiki = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wikiEntries.filter((entry) => {
      if (categoryFilter === 'favorites' && !entry.isFavorite) return false;
      if (categoryFilter === 'saved' && entry.sourceType === 'builtin') return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'favorites' &&
        categoryFilter !== 'saved' &&
        entry.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.contentMarkdown.toLowerCase().includes(q) ||
        entry.confusedWith.toLowerCase().includes(q) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, search, wikiEntries]);

  const activeWiki = useMemo(
    () =>
      filteredWiki.find((e) => e.id === selectedWikiId) ??
      wikiEntries.find((e) => e.id === selectedWikiId) ??
      filteredWiki[0] ??
      null,
    [filteredWiki, selectedWikiId, wikiEntries]
  );

  const personalTopics = useMemo(
    () => wikiEntries.filter((w) => w.sourceType !== 'builtin'),
    [wikiEntries]
  );

  const openNewDialog = () => {
    setEditingId(undefined);
    setFormTitle('');
    setFormCategory('saved');
    setFormSummary('');
    setFormConfusedWith('');
    setFormTags('');
    setFormContent('');
    setDialogOpen(true);
  };

  const openEditDialog = (entry: MentorWikiEntry) => {
    setEditingId(entry.id);
    setFormTitle(entry.title);
    setFormCategory(entry.category);
    setFormSummary(entry.summary);
    setFormConfusedWith(entry.confusedWith);
    setFormTags(entry.tags.join(', '));
    setFormContent(entry.contentMarkdown);
    setDialogOpen(true);
  };

  const handleSaveWikiDialog = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api || !formTitle.trim() || !formContent.trim()) return;
    try {
      const saved = await api.upsertMentorWiki({
        id: editingId,
        category: formCategory,
        title: formTitle.trim(),
        summary: formSummary.trim(),
        confusedWith: formConfusedWith.trim(),
        tags: formTags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        contentMarkdown: formContent.trim(),
        sourceType: editingId ? undefined : 'manual'
      });
      setDialogOpen(false);
      await loadData();
      setSelectedWikiId(saved.id);
    } catch (error) {
      setBanner({ severity: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };

  const handleDeleteWiki = async (id: string) => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    await api.deleteMentorWiki(id);
    await loadData();
  };

  const handleToggleFavorite = async (id: string) => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    const res = await api.toggleMentorWikiFavorite(id);
    setWikiEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isFavorite: res.isFavorite } : item))
    );
  };

  const handleDeleteSession = async (id: string) => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    await api.deleteMentorHistorySession(id);
    await loadData();
  };

  const handleExport = async (format: 'jsonl' | 'json') => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    try {
      const res = await api.exportMentorDataset(format);
      setBanner({ severity: res.ok ? 'success' : 'info', text: res.message });
    } catch (error) {
      setBanner({ severity: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };

  const categoryChips: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: t('ai.wiki.catAll') },
    { id: 'saved', label: `${t('ai.wiki.catSaved')} (${personalTopics.length})` },
    { id: 'favorites', label: t('ai.wiki.catFavorites') },
    { id: 'protocols', label: t('ai.wiki.catProtocols') },
    { id: 'tcpip-routing', label: t('ai.wiki.catTcpip') },
    { id: 'dns-dhcp-ad', label: t('ai.wiki.catDnsAd') },
    { id: 'windows-tools', label: t('ai.wiki.catWindows') },
    { id: 'security', label: t('ai.wiki.catSecurity') }
  ];

  return (
    <Stack spacing={1.5} sx={{ height: '100%', minHeight: 0 }}>
      {/* Header */}
      {!hideHeader && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              {t('ai.wiki.title')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t('ai.wiki.subtitle')}
            </Typography>
          </Box>
          <Button
            size="small"
            variant="contained"
            startIcon={<AddIcon fontSize="small" />}
            onClick={openNewDialog}
            sx={{ textTransform: 'none' }}
          >
            {t('ai.wiki.addNote')}
          </Button>
        </Stack>
      )}

      {hideHeader && subTab === 'wiki' && (
        <Stack direction="row" justifyContent="flex-end">
          <Button
            size="small"
            variant="contained"
            startIcon={<AddIcon fontSize="small" />}
            onClick={openNewDialog}
            sx={{ textTransform: 'none' }}
          >
            {t('ai.wiki.addNote')}
          </Button>
        </Stack>
      )}

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)} sx={{ py: 0.35 }}>
          {banner.text}
        </Alert>
      )}

      {/* Sub-navigation tabs */}
      {!controlledSubTab && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={subTab}
            onChange={(_e, v: ActiveSubTab) => {
              setSubTab(v);
              void loadData();
            }}
            sx={{ minHeight: 38 }}
          >
            <Tab
              value="wiki"
              icon={<MenuBookOutlinedIcon sx={{ fontSize: 17 }} />}
              iconPosition="start"
              label={`${t('ai.wiki.tabWiki')} (${wikiEntries.length})`}
              sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
            />
            <Tab
              value="history"
              icon={<HistoryOutlinedIcon sx={{ fontSize: 17 }} />}
              iconPosition="start"
              label={`${t('ai.wiki.tabHistory')} (${sessions.length})`}
              sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
            />
            <Tab
              value="profile"
              icon={<PsychologyOutlinedIcon sx={{ fontSize: 17 }} />}
              iconPosition="start"
              label={t('ai.wiki.tabProfile')}
              sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
            />
          </Tabs>
        </Box>
      )}

      {/* TAB 1: WIKI GLOSSARY */}
      {subTab === 'wiki' && (
        <Stack spacing={1.25} sx={{ flex: 1, minHeight: 0 }}>
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('ai.wiki.searchPlaceholder')}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              )
            }}
          />

          <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
            {categoryChips.map((chip) => (
              <Chip
                key={chip.id}
                size="small"
                label={chip.label}
                clickable
                color={categoryFilter === chip.id ? 'primary' : 'default'}
                variant={categoryFilter === chip.id ? 'filled' : 'outlined'}
                onClick={() => setCategoryFilter(chip.id)}
              />
            ))}
          </Stack>

          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '330px 1fr' },
              gap: 1.5
            }}
          >
            {/* Left list */}
            <Paper
              variant="outlined"
              sx={{
                overflowY: 'auto',
                p: 1,
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75
              }}
            >
              {filteredWiki.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                  {t('ai.wiki.emptyWiki')}
                </Typography>
              ) : (
                filteredWiki.map((item) => {
                  const selected = activeWiki?.id === item.id;
                  return (
                    <Box
                      key={item.id}
                      onClick={() => setSelectedWikiId(item.id)}
                      sx={{
                        p: 1.1,
                        borderRadius: 1.5,
                        cursor: 'pointer',
                        border: '1px solid',
                        borderColor: selected ? 'primary.main' : 'divider',
                        bgcolor: selected
                          ? resolvedTheme === 'dark'
                            ? 'rgba(56, 139, 253, 0.14)'
                            : 'rgba(37, 99, 235, 0.08)'
                          : 'transparent',
                        '&:hover': {
                          bgcolor:
                            resolvedTheme === 'dark'
                              ? 'rgba(255, 255, 255, 0.04)'
                              : 'rgba(15, 23, 42, 0.03)'
                        }
                      }}
                    >
                      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={0.5}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: 12.5, lineHeight: 1.3 }}>
                          {item.title}
                        </Typography>
                        <IconButton
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleFavorite(item.id);
                          }}
                          sx={{ p: 0.2 }}
                        >
                          {item.isFavorite ? (
                            <StarIcon sx={{ fontSize: 16, color: '#F59E0B' }} />
                          ) : (
                            <StarBorderIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
                          )}
                        </IconButton>
                      </Stack>
                      {item.summary && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            mt: 0.35
                          }}
                        >
                          {item.summary}
                        </Typography>
                      )}
                      <Stack direction="row" spacing={0.5} sx={{ mt: 0.6, flexWrap: 'wrap', gap: 0.4 }}>
                        <Chip
                          size="small"
                          label={
                            item.sourceType === 'builtin'
                              ? t('ai.wiki.sourceBuiltin')
                              : item.sourceType === 'chat'
                                ? t('ai.wiki.sourceChat')
                                : t('ai.wiki.sourceManual')
                          }
                          color={item.sourceType === 'builtin' ? 'default' : 'secondary'}
                          variant="outlined"
                          sx={{ height: 18, fontSize: 10 }}
                        />
                      </Stack>
                    </Box>
                  );
                })
              )}
            </Paper>

            {/* Right reader */}
            <Paper variant="outlined" sx={{ overflowY: 'auto', p: 2, borderRadius: 2 }}>
              {!activeWiki ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                  {t('ai.wiki.selectPrompt')}
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  <Stack
                    direction="row"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    spacing={1}
                    flexWrap="wrap"
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 17 }}>
                        {activeWiki.title}
                      </Typography>
                      {activeWiki.summary && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                          {activeWiki.summary}
                        </Typography>
                      )}
                    </Box>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        startIcon={<AutoAwesomeOutlinedIcon sx={{ fontSize: 15 }} />}
                        onClick={() =>
                          onAskMentorPrompt(
                            `Расскажи подробнее на практическом примере про: ${activeWiki.title}`
                          )
                        }
                        sx={{ textTransform: 'none', fontSize: 12 }}
                      >
                        {t('ai.wiki.askMentor')}
                      </Button>
                      {activeWiki.sourceType !== 'builtin' && (
                        <>
                          <IconButton size="small" onClick={() => openEditDialog(activeWiki)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => void handleDeleteWiki(activeWiki.id)}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </>
                      )}
                    </Stack>
                  </Stack>

                  {activeWiki.confusedWith && (
                    <Alert severity="info" sx={{ py: 0.4, fontSize: 12.5 }}>
                      <strong>{t('ai.wiki.confusedWith')}</strong> {activeWiki.confusedWith}
                    </Alert>
                  )}

                  {activeWiki.imageDataUrl && (
                    <Box
                      component="img"
                      src={activeWiki.imageDataUrl}
                      alt={activeWiki.title}
                      sx={{
                        maxWidth: 420,
                        maxHeight: 200,
                        objectFit: 'contain',
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: resolvedTheme === 'dark' ? '#0B0F17' : '#F4F6FA',
                        p: 0.5,
                        alignSelf: 'flex-start'
                      }}
                    />
                  )}

                  <Divider />

                  <MentorMarkdown
                    content={activeWiki.contentMarkdown}
                    resolvedTheme={resolvedTheme}
                    fontSize={13.5}
                    onOpenInConsole={onOpenInConsole}
                  />

                  {activeWiki.tags.length > 0 && (
                    <Stack direction="row" spacing={0.6} sx={{ pt: 1, flexWrap: 'wrap', gap: 0.6 }}>
                      {activeWiki.tags.map((tag) => (
                        <Chip
                          key={tag}
                          size="small"
                          label={`#${tag}`}
                          variant="outlined"
                          onClick={() => setSearch(tag)}
                          sx={{ height: 22, fontSize: 11 }}
                        />
                      ))}
                    </Stack>
                  )}
                </Stack>
              )}
            </Paper>
          </Box>
        </Stack>
      )}

      {/* TAB 2: CHAT HISTORY */}
      {subTab === 'history' && (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '330px 1fr' },
            gap: 1.5
          }}
        >
          <Paper
            variant="outlined"
            sx={{
              overflowY: 'auto',
              p: 1,
              borderRadius: 2,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75
            }}
          >
            {sessions.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                {t('ai.wiki.historyEmpty')}
              </Typography>
            ) : (
              sessions.map((s) => {
                const selected = selectedSessionId === s.id;
                return (
                  <Box
                    key={s.id}
                    onClick={() => setSelectedSessionId(s.id)}
                    sx={{
                      p: 1.1,
                      borderRadius: 1.5,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: selected ? 'primary.main' : 'divider',
                      bgcolor: selected
                        ? resolvedTheme === 'dark'
                          ? 'rgba(56, 139, 253, 0.14)'
                          : 'rgba(37, 99, 235, 0.08)'
                        : 'transparent'
                    }}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: 12.5 }} noWrap>
                        {s.title}
                      </Typography>
                      {s.hasImages && <ImageOutlinedIcon sx={{ fontSize: 15, color: 'secondary.main' }} />}
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.4 }}>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(s.updatedAt).toLocaleString()}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.6} sx={{ mt: 0.5, flexWrap: 'wrap', gap: 0.4 }}>
                      <Chip
                        size="small"
                        label={t('ai.wiki.historyMessages', { count: s.messageCount })}
                        variant="outlined"
                        sx={{ height: 18, fontSize: 10 }}
                      />
                      <Chip
                        size="small"
                        label={t('ai.wiki.historyTokens', { tokens: s.totalTokens.toLocaleString() })}
                        variant="outlined"
                        sx={{ height: 18, fontSize: 10 }}
                      />
                      {s.model && (
                        <Chip
                          size="small"
                          label={s.model}
                          variant="outlined"
                          sx={{ height: 18, fontSize: 10 }}
                        />
                      )}
                    </Stack>
                  </Box>
                );
              })
            )}
          </Paper>

          <Paper variant="outlined" sx={{ overflowY: 'auto', p: 2, borderRadius: 2 }}>
            {!selectedSession ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                {t('ai.wiki.selectPrompt')}
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {selectedSession.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {selectedSession.model} · {new Date(selectedSession.updatedAt).toLocaleString()}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={0.75}>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<ChatOutlinedIcon sx={{ fontSize: 15 }} />}
                      onClick={() => onContinueSession(selectedSession)}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('ai.wiki.historyContinue')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      startIcon={<DeleteOutlineIcon sx={{ fontSize: 15 }} />}
                      onClick={() => void handleDeleteSession(selectedSession.id)}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('ai.wiki.historyDelete')}
                    </Button>
                  </Stack>
                </Stack>
                <Divider />
                <Stack spacing={1.25}>
                  {selectedSession.messages.map((msg) => (
                    <Box
                      key={msg.id}
                      sx={{
                        p: 1.35,
                        borderRadius: 2,
                        border: '1px solid',
                        borderColor: msg.role === 'user' ? 'primary.main' : 'divider',
                        bgcolor:
                          msg.role === 'user'
                            ? resolvedTheme === 'dark'
                              ? 'rgba(56, 139, 253, 0.14)'
                              : 'rgba(37, 99, 235, 0.08)'
                            : resolvedTheme === 'dark'
                              ? 'rgba(255, 255, 255, 0.03)'
                              : 'rgba(15, 23, 42, 0.03)'
                      }}
                    >
                      {msg.imageDataUrl && (
                        <Box
                          component="img"
                          src={msg.imageDataUrl}
                          alt="Session capture"
                          sx={{
                            maxWidth: 320,
                            maxHeight: 160,
                            objectFit: 'contain',
                            borderRadius: 1,
                            mb: 1,
                            border: '1px solid',
                            borderColor: 'divider'
                          }}
                        />
                      )}
                      {msg.role === 'user' ? (
                        <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>
                          {msg.text}
                        </Typography>
                      ) : (
                        <MentorMarkdown
                          content={msg.text}
                          resolvedTheme={resolvedTheme}
                          fontSize={13}
                          onOpenInConsole={onOpenInConsole}
                        />
                      )}
                    </Box>
                  ))}
                </Stack>
              </Stack>
            )}
          </Paper>
        </Box>
      )}

      {/* TAB 3: ADAPTIVE MEMORY & DATASET EXPORT */}
      {subTab === 'profile' && (
        <Stack spacing={2} sx={{ overflowY: 'auto', pr: 0.5 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                {t('ai.wiki.profileHeading')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('ai.wiki.profileDesc')}
              </Typography>
              {personalTopics.length === 0 ? (
                <Alert severity="info" sx={{ py: 0.5 }}>
                  {t('ai.wiki.profileLearnedEmpty')}
                </Alert>
              ) : (
                <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                  {personalTopics.map((item) => (
                    <Chip
                      key={item.id}
                      label={item.title}
                      color="primary"
                      variant="outlined"
                      onClick={() => {
                        setSubTab('wiki');
                        setSelectedWikiId(item.id);
                      }}
                    />
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                {t('ai.wiki.exportHeading')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('ai.wiki.exportDesc')}
              </Typography>
              <Stack direction="row" spacing={1.25} flexWrap="wrap" gap={1}>
                <Button
                  variant="contained"
                  startIcon={<DownloadOutlinedIcon fontSize="small" />}
                  onClick={() => void handleExport('jsonl')}
                  sx={{ textTransform: 'none' }}
                >
                  {t('ai.wiki.exportJsonl')}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<DownloadOutlinedIcon fontSize="small" />}
                  onClick={() => void handleExport('json')}
                  sx={{ textTransform: 'none' }}
                >
                  {t('ai.wiki.exportJson')}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      )}

      {/* Add / Edit Wiki Entry Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editingId ? t('ai.wiki.editNote') : t('ai.wiki.addNote')}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField
              size="small"
              fullWidth
              label={t('ai.wiki.dialogTitle')}
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />
            <FormControl size="small" fullWidth>
              <Select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as MentorWikiCategory)}
              >
                <MenuItem value="saved">{t('ai.wiki.catSaved')}</MenuItem>
                <MenuItem value="protocols">{t('ai.wiki.catProtocols')}</MenuItem>
                <MenuItem value="tcpip-routing">{t('ai.wiki.catTcpip')}</MenuItem>
                <MenuItem value="dns-dhcp-ad">{t('ai.wiki.catDnsAd')}</MenuItem>
                <MenuItem value="windows-tools">{t('ai.wiki.catWindows')}</MenuItem>
                <MenuItem value="security">{t('ai.wiki.catSecurity')}</MenuItem>
              </Select>
            </FormControl>
            <TextField
              size="small"
              fullWidth
              label={t('ai.wiki.dialogSummary')}
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label={t('ai.wiki.dialogConfusedWith')}
              value={formConfusedWith}
              onChange={(e) => setFormConfusedWith(e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label={t('ai.wiki.dialogTags')}
              value={formTags}
              onChange={(e) => setFormTags(e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              multiline
              minRows={7}
              maxRows={14}
              label={t('ai.wiki.dialogContent')}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('ai.wiki.dialogCancel')}</Button>
          <Button
            variant="contained"
            disabled={!formTitle.trim() || !formContent.trim()}
            onClick={() => void handleSaveWikiDialog()}
          >
            {t('ai.wiki.dialogSave')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
