import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  Grid,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined';
import BugReportOutlinedIcon from '@mui/icons-material/BugReportOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import SearchIcon from '@mui/icons-material/Search';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import { useI18n } from '../../renderer/i18n';
import type { AiMentorContext } from '../../shared/aiTypes';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import {
  LEARNING_TRACK_LEVELS,
  LEARNING_TRACK_TOPICS,
  findLearningTopicById
} from '../../shared/learningTrackData';
import type {
  LearningLevelNumber,
  LearningTrackTopic
} from '../../shared/learningTrackTypes';
import { findNetworkNodeById } from '../../shared/networkExplorerData';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { findArchNodeById } from '../../shared/windowsArchitectureData';
import type { LiveLabJumpTarget } from '../../shared/windowsArchitectureTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';
const EXPLORED_STORAGE_KEY = 'mentorium.learningTrack.explored.v1';

function readExploredIds(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(EXPLORED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveExploredIds(ids: string[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(EXPLORED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors.
  }
}

export interface LearningTrackViewProps {
  resolvedTheme: ResolvedTheme;
  onJumpToWindowsNode: (windowsNodeId: string) => void;
  onJumpToNetworkNode: (networkNodeId: string) => void;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
  onContextChange?: (ctx: AiMentorContext) => void;
}

export function LearningTrackView({
  resolvedTheme,
  onJumpToWindowsNode,
  onJumpToNetworkNode,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor,
  onContextChange
}: LearningTrackViewProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);

  const [levelFilter, setLevelFilter] = useState<'all' | LearningLevelNumber>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(LEARNING_TRACK_TOPICS[0].id);
  const [exploredIds, setExploredIds] = useState<string[]>(readExploredIds);
  const [notesByTopic, setNotesByTopic] = useState<Record<string, string>>({});
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteBanner, setNoteBanner] = useState<{ severity: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [quickTermInput, setQuickTermInput] = useState('');

  // Load persisted notes & voluntary explored state from SQLite on mount
  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    void api
      .listLearningTrackStates()
      .then((rows) => {
        const nextNotes: Record<string, string> = {};
        const dbExplored: string[] = [];
        for (const row of rows) {
          if (row.noteText) nextNotes[row.topicId] = row.noteText;
          if (row.explored) dbExplored.push(row.topicId);
        }
        setNotesByTopic(nextNotes);
        if (dbExplored.length > 0) {
          setExploredIds((prev) => {
            const merged = Array.from(new Set([...prev, ...dbExplored]));
            saveExploredIds(merged);
            return merged;
          });
        }
      })
      .catch(() => undefined);
  }, []);

  const exploredSet = useMemo(() => new Set(exploredIds), [exploredIds]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LEARNING_TRACK_TOPICS.filter((topic) => {
      if (levelFilter !== 'all' && topic.level !== levelFilter) return false;
      if (!q) return true;
      const haystack = [
        topic.title.en,
        topic.title.ru,
        topic.shortSubtitle.en,
        topic.shortSubtitle.ru,
        ...topic.clickableTerms.map((term) => term.label)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [levelFilter, searchQuery]);

  const selectedTopic: LearningTrackTopic = useMemo(() => {
    const exact = findLearningTopicById(selectedTopicId);
    if (exact && filteredTopics.some((tp) => tp.id === exact.id)) return exact;
    return filteredTopics[0] ?? LEARNING_TRACK_TOPICS[0];
  }, [filteredTopics, selectedTopicId]);

  const selectedLevelMeta = useMemo(
    () => LEARNING_TRACK_LEVELS.find((l) => l.level === selectedTopic.level) ?? LEARNING_TRACK_LEVELS[0],
    [selectedTopic.level]
  );

  // Sync active topic context into AI Mentor
  useEffect(() => {
    if (!onContextChange) return;
    onContextChange({
      domain: 'studio',
      view: 'learning-track',
      level: selectedTopic.level,
      subsystemId: selectedTopic.id,
      subsystemTitle: loc(selectedLevelMeta.title),
      componentId: selectedTopic.id,
      componentTitle: loc(selectedTopic.title),
      componentSummary: loc(selectedTopic.shortSubtitle),
      relatedTechnologies: selectedTopic.clickableTerms.map((term) => term.label)
    });
  }, [language, onContextChange, selectedLevelMeta, selectedTopic]);

  // Keep note draft synced when switching topics
  useEffect(() => {
    setNoteDraft(notesByTopic[selectedTopic.id] ?? '');
    setNoteBanner(null);
  }, [notesByTopic, selectedTopic.id]);

  const toggleExplored = (topicId: string) => {
    const willBeExplored = !exploredSet.has(topicId);
    setExploredIds((prev) => {
      const next = willBeExplored
        ? Array.from(new Set([...prev, topicId]))
        : prev.filter((id) => id !== topicId);
      saveExploredIds(next);
      return next;
    });
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (api) {
      void api
        .saveLearningTrackState({ topicId, explored: willBeExplored })
        .catch(() => undefined);
    }
  };

  const handleSaveNote = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    setNoteSaving(true);
    setNoteBanner(null);
    try {
      if (api) {
        const saved = await api.saveLearningTrackState({
          topicId: selectedTopic.id,
          noteText: noteDraft
        });
        setNotesByTopic((prev) => ({ ...prev, [selectedTopic.id]: saved.noteText }));
      } else {
        setNotesByTopic((prev) => ({ ...prev, [selectedTopic.id]: noteDraft }));
      }
      setNoteBanner({ severity: 'success', text: t('learningTrack.notes.saved') });
    } catch (error) {
      setNoteBanner({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setNoteSaving(false);
    }
  };

  const handleSaveNoteToWiki = async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    const trimmed = noteDraft.trim();
    if (!api || !trimmed) return;
    setNoteSaving(true);
    setNoteBanner(null);
    try {
      await api.upsertMentorWiki({
        title: `${loc(selectedTopic.title)} (Track L${selectedTopic.level})`,
        category: 'saved',
        summary: loc(selectedTopic.shortSubtitle).slice(0, 160),
        contentMarkdown: `### ${loc(selectedTopic.title)}\n\n${trimmed}`,
        tags: ['learning-track', `level-${selectedTopic.level}`],
        sourceType: 'manual'
      });
      setNoteBanner({ severity: 'success', text: t('learningTrack.notes.savedToWiki') });
    } catch (error) {
      setNoteBanner({
        severity: 'error',
        text: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setNoteSaving(false);
    }
  };

  const incidentSimPrompt =
    language === 'ru'
      ? `Давай проведём интерактивную симуляцию реального инцидента по теме «${selectedTopic.title.ru}» (Уровень ${selectedTopic.level}). Опиши короткий правдоподобный кейс (симптом от пользователя или мониторинга) БЕЗ готового ответа, и предложи мне 1–2 первых шага диагностики в Mentorium (Live Lab, Windows/Network Explorer или read-only PowerShell). Веди меня пошагово, пока я сам не найду причину.`
      : `Let's run an interactive real-world incident simulation on "${selectedTopic.title.en}" (Level ${selectedTopic.level}). Present a realistic symptom WITHOUT giving away the root cause, and guide me step-by-step using Mentorium tools (Live Lab, Explorers, or read-only PowerShell) until I isolate the root cause myself.`;

  const handleQuickTermAsk = () => {
    const term = quickTermInput.trim();
    if (!term) return;
    const prompt =
      language === 'ru'
        ? `В рамках темы «${selectedTopic.title.ru}» (Уровень ${selectedTopic.level}) объясни подробно и наглядно термин или вопрос: «${term}». Покажи, как это связано с Windows и сетями, и дай 1–2 безопасные read-only команды для проверки на этом ПК.`
        : `Within the topic "${selectedTopic.title.en}" (Level ${selectedTopic.level}), explain clearly: "${term}". Show how it connects Windows internals and networking, and include 1-2 safe read-only commands to inspect it on this PC.`;
    setQuickTermInput('');
    onAskMentor(prompt);
  };

  const fullTopicPrompt =
    language === 'ru'
      ? `Проведи со мной интерактивный инженерный разбор темы «${selectedTopic.title.ru}» (Уровень ${selectedTopic.level}). Дай короткую структурную схему, главные подводные камни и 1 практический шаг для проверки прямо в Mentorium.`
      : `Walk me through an interactive engineering breakdown of "${selectedTopic.title.en}" (Level ${selectedTopic.level}). Give a concise mental model, key pitfalls, and 1 practical check to run inside Mentorium.`;

  const isSelectedExplored = exploredSet.has(selectedTopic.id);

  return (
    <Stack spacing={1.5} sx={{ height: '100%', minHeight: 0 }}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'flex-start', md: 'center' }}
        justifyContent="space-between"
        spacing={1}
        sx={{ flexShrink: 0 }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              {t('learningTrack.title')}
            </Typography>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={t('learningTrack.exploredCounter', {
                done: exploredIds.length,
                total: LEARNING_TRACK_TOPICS.length
              })}
              sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {t('learningTrack.subtitle')}
          </Typography>
        </Box>

        <TextField
          size="small"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('learningTrack.searchPlaceholder')}
          sx={{ width: { xs: '100%', md: 280 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
              </InputAdornment>
            )
          }}
        />
      </Stack>

      {/* Level Filter Strip */}
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
        <Chip
          size="small"
          clickable
          label={t('learningTrack.filterAll')}
          color={levelFilter === 'all' ? 'primary' : 'default'}
          variant={levelFilter === 'all' ? 'filled' : 'outlined'}
          onClick={() => setLevelFilter('all')}
        />
        {LEARNING_TRACK_LEVELS.map((lvl) => (
          <Chip
            key={lvl.level}
            size="small"
            clickable
            label={`${lvl.badge} · ${
              language === 'ru'
                ? lvl.title.ru.replace(/^Уровень \d+ — /, '').split(':')[0]
                : lvl.title.en.split(':')[0]
            }`}
            color={levelFilter === lvl.level ? 'primary' : 'default'}
            variant={levelFilter === lvl.level ? 'filled' : 'outlined'}
            onClick={() => setLevelFilter(lvl.level)}
          />
        ))}
      </Stack>

      {/* Main Split Workspace */}
      <Grid container spacing={1.75} sx={{ flex: 1, minHeight: 0 }}>
        {/* Left: 5-Level Curriculum List */}
        <Grid
          item
          xs={12}
          lg={5}
          sx={{
            height: { lg: '100%' },
            overflowY: { lg: 'auto' },
            pr: { lg: 0.5 },
            pb: 8
          }}
        >
          <Stack spacing={1.5}>
            {LEARNING_TRACK_LEVELS.map((lvl) => {
              const levelTopics = filteredTopics.filter((tp) => tp.level === lvl.level);
              if (levelTopics.length === 0) return null;
              return (
                <Box key={lvl.level}>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75, px: 0.25 }}>
                    <Chip
                      size="small"
                      label={lvl.badge}
                      color="primary"
                      variant="outlined"
                      sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }}
                    />
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {loc(lvl.title)}
                    </Typography>
                  </Stack>

                  <Stack spacing={0.75}>
                    {levelTopics.map((topic) => {
                      const active = topic.id === selectedTopic.id;
                      const done = exploredSet.has(topic.id);
                      return (
                        <Card
                          key={topic.id}
                          sx={{
                            border: active ? '1.5px solid' : '1px solid',
                            borderColor: active
                              ? resolvedTheme === 'dark'
                                ? 'rgba(96, 165, 250, 0.78)'
                                : 'primary.main'
                              : tokens.border,
                            bgcolor: active
                              ? resolvedTheme === 'dark'
                                ? 'rgba(59, 130, 246, 0.12)'
                                : 'rgba(37, 99, 235, 0.07)'
                              : 'background.paper'
                          }}
                        >
                          <CardActionArea onClick={() => setSelectedTopicId(topic.id)}>
                            <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                              <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
                                    {topic.order}. {loc(topic.title)}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ display: 'block', mt: 0.3, lineHeight: 1.35 }}
                                  >
                                    {loc(topic.shortSubtitle)}
                                  </Typography>
                                </Box>
                                {done && (
                                  <CheckCircleIcon
                                    sx={{ fontSize: 17, color: 'success.main', flexShrink: 0, mt: 0.2 }}
                                  />
                                )}
                              </Stack>
                            </CardContent>
                          </CardActionArea>
                        </Card>
                      );
                    })}
                  </Stack>
                </Box>
              );
            })}

            {filteredTopics.length === 0 && (
              <Alert severity="info" variant="outlined">
                {t('learningTrack.emptySearch')}
              </Alert>
            )}
          </Stack>
        </Grid>

        {/* Right: Interactive Topic Workspace */}
        <Grid item xs={12} lg={7} sx={{ height: { lg: '100%' } }}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid',
              borderColor: tokens.border,
              overflow: 'hidden'
            }}
          >
            {/* Topic Header */}
            <Box
              sx={{
                p: 2,
                borderBottom: 1,
                borderColor: 'divider',
                bgcolor:
                  resolvedTheme === 'dark' ? 'rgba(59,130,246,0.05)' : 'rgba(37,99,235,0.03)'
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                spacing={1}
              >
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <SchoolOutlinedIcon color="primary" fontSize="small" />
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={`${selectedLevelMeta.badge} · #${selectedTopic.order}`}
                    sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
                  />
                </Stack>

                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant={isSelectedExplored ? 'contained' : 'outlined'}
                    color={isSelectedExplored ? 'success' : 'primary'}
                    startIcon={
                      isSelectedExplored ? (
                        <CheckCircleIcon sx={{ fontSize: 15 }} />
                      ) : (
                        <CheckCircleOutlineIcon sx={{ fontSize: 15 }} />
                      )
                    }
                    onClick={() => toggleExplored(selectedTopic.id)}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    {isSelectedExplored
                      ? t('learningTrack.explored')
                      : t('learningTrack.markExplored')}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    startIcon={<BugReportOutlinedIcon sx={{ fontSize: 15 }} />}
                    onClick={() => onAskMentor(incidentSimPrompt)}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    {t('learningTrack.simulateIncident')}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    startIcon={<AutoAwesomeOutlinedIcon sx={{ fontSize: 15 }} />}
                    onClick={() => onAskMentor(fullTopicPrompt)}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    {t('learningTrack.discussTopic')}
                  </Button>
                </Stack>
              </Stack>

              <Typography variant="h6" sx={{ fontWeight: 700, mt: 1, lineHeight: 1.25 }}>
                {loc(selectedTopic.title)}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {loc(selectedTopic.summary)}
              </Typography>
            </Box>

            {/* Scrollable Body */}
            <CardContent sx={{ flex: 1, overflowY: 'auto', p: 2, '&:last-child': { pb: 9 } }}>
              <Stack spacing={2}>
                {/* 1. Clickable Terms -> Direct AI Mentor Chat */}
                <Box>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                    <AutoAwesomeOutlinedIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                    <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                      {t('learningTrack.section.clickableTerms')}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                    {t('learningTrack.section.clickableTermsHint')}
                  </Typography>

                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {selectedTopic.clickableTerms.map((term) => (
                      <Chip
                        key={term.id}
                        clickable
                        color="primary"
                        variant="outlined"
                        icon={<AutoAwesomeOutlinedIcon sx={{ fontSize: '14px !important' }} />}
                        label={term.label}
                        onClick={() => onAskMentor(loc(term.prompt))}
                        sx={{ fontWeight: 600, fontSize: '0.76rem' }}
                      />
                    ))}
                  </Stack>

                  {/* Quick type-any-term -> open straight in AI Mentor */}
                  <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                    <TextField
                      size="small"
                      fullWidth
                      value={quickTermInput}
                      onChange={(e) => setQuickTermInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickTermAsk();
                        }
                      }}
                      placeholder={t('learningTrack.quickAskPlaceholder')}
                    />
                    <Button
                      size="small"
                      variant="contained"
                      color="secondary"
                      disabled={!quickTermInput.trim()}
                      endIcon={<SendRoundedIcon sx={{ fontSize: 15 }} />}
                      onClick={handleQuickTermAsk}
                      sx={{ textTransform: 'none', flexShrink: 0, px: 1.5 }}
                    >
                      {t('learningTrack.quickAskButton')}
                    </Button>
                  </Stack>
                </Box>

                <Divider />

                {/* 2. Explore Directly Inside Mentorium (Windows Explorer / Network Explorer / Live Lab) */}
                <Box>
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.75 }}
                  >
                    {t('learningTrack.section.openInMentorium')}
                  </Typography>

                  <Stack spacing={0.75}>
                    {selectedTopic.windowsNodeIds.map((winId) => {
                      const winNode = findArchNodeById(winId);
                      if (!winNode) return null;
                      return (
                        <Button
                          key={`win-${winId}`}
                          size="small"
                          variant="outlined"
                          color="primary"
                          startIcon={<AccountTreeOutlinedIcon sx={{ fontSize: 16 }} />}
                          endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                          onClick={() => onJumpToWindowsNode(winId)}
                          sx={{ justifyContent: 'space-between', textTransform: 'none', fontWeight: 600 }}
                        >
                          <Box component="span" sx={{ flex: 1, textAlign: 'left', ml: 0.5 }}>
                            Windows Explorer — {loc(winNode.title)}
                          </Box>
                        </Button>
                      );
                    })}

                    {selectedTopic.networkNodeIds.map((netId) => {
                      const netNode = findNetworkNodeById(netId);
                      if (!netNode) return null;
                      return (
                        <Button
                          key={`net-${netId}`}
                          size="small"
                          variant="outlined"
                          color="primary"
                          startIcon={<HubOutlinedIcon sx={{ fontSize: 16 }} />}
                          endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                          onClick={() => onJumpToNetworkNode(netId)}
                          sx={{ justifyContent: 'space-between', textTransform: 'none', fontWeight: 600 }}
                        >
                          <Box component="span" sx={{ flex: 1, textAlign: 'left', ml: 0.5 }}>
                            Network Explorer — {loc(netNode.title)}
                          </Box>
                        </Button>
                      );
                    })}

                    {selectedTopic.liveLabLinks.map((link) => (
                      <Button
                        key={`lab-${link.target}-${link.label.en}`}
                        size="small"
                        variant="outlined"
                        color="secondary"
                        endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                        onClick={() => onOpenLiveLab(link.target)}
                        sx={{ justifyContent: 'space-between', textTransform: 'none', fontWeight: 600 }}
                      >
                        <span>Live Lab — {loc(link.label)}</span>
                      </Button>
                    ))}
                  </Stack>
                </Box>

                <Divider />

                {/* 3. Mini-Practice on This PC */}
                <Box>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                    <TerminalOutlinedIcon sx={{ fontSize: 16, color: 'success.main' }} />
                    <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                      {t('learningTrack.section.miniPractice')}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                    {loc(selectedTopic.miniPractice)}
                  </Typography>

                  {selectedTopic.practiceCommand && (
                    <Paper
                      variant="outlined"
                      sx={{ p: 1.25, borderRadius: 1.5, borderColor: tokens.border }}
                    >
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1}
                        sx={{ mb: 0.5 }}
                      >
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {loc(selectedTopic.practiceCommand.title)}
                        </Typography>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<TerminalOutlinedIcon sx={{ fontSize: 14 }} />}
                          onClick={() =>
                            onOpenInConsole({
                              command: selectedTopic.practiceCommand!.command,
                              shell: selectedTopic.practiceCommand!.shell,
                              sourceTitle: loc(selectedTopic.practiceCommand!.title)
                            })
                          }
                          sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.15, px: 0.9 }}
                        >
                          {t('winExplorer.openInConsole')}
                        </Button>
                      </Stack>
                      <Box
                        component="pre"
                        sx={{
                          m: 0,
                          p: 0.85,
                          borderRadius: 1,
                          fontFamily: MONO_FONT,
                          fontSize: '0.72rem',
                          overflowX: 'auto',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          bgcolor:
                            resolvedTheme === 'dark'
                              ? 'rgba(0,0,0,0.35)'
                              : 'rgba(15,23,42,0.05)'
                        }}
                      >
                        {selectedTopic.practiceCommand.command}
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                        {loc(selectedTopic.practiceCommand.explanation)}
                      </Typography>
                    </Paper>
                  )}
                </Box>

                <Divider />

                {/* 4. Personal Engineering Notes (SQLite persisted + Save to Knowledge Hub) */}
                <Box>
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    sx={{ mb: 0.75 }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <EditNoteOutlinedIcon sx={{ fontSize: 17, color: 'primary.main' }} />
                      <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                        {t('learningTrack.section.personalNotes')}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75}>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={noteSaving || !noteDraft.trim()}
                        startIcon={<BookmarkAddOutlinedIcon sx={{ fontSize: 14 }} />}
                        onClick={() => void handleSaveNoteToWiki()}
                        sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.2 }}
                      >
                        {t('learningTrack.notes.saveToWiki')}
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        color="primary"
                        disabled={noteSaving}
                        startIcon={<SaveOutlinedIcon sx={{ fontSize: 14 }} />}
                        onClick={() => void handleSaveNote()}
                        sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.2 }}
                      >
                        {t('learningTrack.notes.save')}
                      </Button>
                    </Stack>
                  </Stack>

                  {noteBanner && (
                    <Alert
                      severity={noteBanner.severity}
                      onClose={() => setNoteBanner(null)}
                      sx={{ mb: 1, py: 0.25 }}
                    >
                      {noteBanner.text}
                    </Alert>
                  )}

                  <TextField
                    multiline
                    minRows={3}
                    maxRows={8}
                    fullWidth
                    size="small"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={t('learningTrack.notes.placeholder')}
                  />
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}
