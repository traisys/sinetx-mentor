import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  Grid,
  Stack,
  Typography
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import LanOutlinedIcon from '@mui/icons-material/LanOutlined';
import RadarOutlinedIcon from '@mui/icons-material/RadarOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import { useI18n } from '../../renderer/i18n';
import type {
  MentorChatSessionRecord,
  MentorChatSessionSummary
} from '../../shared/aiTypes';
import type { CaptureEnvironmentStatus } from '../../shared/captureTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import type { KnowledgeHubTab } from '../knowledge-hub';

export interface StudioHomeViewProps {
  resolvedTheme: ResolvedTheme;
  captureEnv: CaptureEnvironmentStatus | null;
  onOpenWindowsExplorer: () => void;
  onOpenNetworkExplorer: () => void;
  onOpenLearningTrack: () => void;
  onOpenNetworkLive: (tab?: 'overview' | 'connections' | 'wireless' | 'diagnostics') => void;
  onOpenTrafficLab: (tab?: 'packets' | 'http') => void;
  onOpenLanSecurity: (tab?: 'scanner' | 'topology' | 'security') => void;
  onOpenWindowsTools: () => void;
  onOpenKnowledgeHub: (tab?: KnowledgeHubTab) => void;
  onOpenConsole: () => void;
  onStartLoupe: () => void;
  onAskMentorPrompt: (prompt: string) => void;
  onContinueSession: (session: MentorChatSessionRecord) => void;
}

export function StudioHomeView({
  resolvedTheme,
  captureEnv,
  onOpenWindowsExplorer,
  onOpenNetworkExplorer,
  onOpenLearningTrack,
  onOpenNetworkLive,
  onOpenTrafficLab,
  onOpenLanSecurity,
  onOpenWindowsTools,
  onOpenKnowledgeHub,
  onOpenConsole,
  onStartLoupe: _onStartLoupe,
  onAskMentorPrompt,
  onContinueSession
}: StudioHomeViewProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];

  const [recentSessions, setRecentSessions] = useState<MentorChatSessionSummary[]>([]);
  const [wikiCount, setWikiCount] = useState<number>(0);
  const [savedNotesCount, setSavedNotesCount] = useState<number>(0);
  const [commandCount, setCommandCount] = useState<number>(0);

  const loadStudioStats = useCallback(async () => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    try {
      const [sessions, wiki, commands] = await Promise.all([
        api.listMentorHistory().catch(() => []),
        api.listMentorWiki().catch(() => []),
        api.listKnowledgeEntries().catch(() => [])
      ]);
      setRecentSessions(sessions.slice(0, 6));
      setWikiCount(wiki.length);
      setSavedNotesCount(wiki.filter((e) => e.sourceType !== 'builtin').length);
      setCommandCount(commands.length);
    } catch {
      // Ignore transient load errors on startup.
    }
  }, []);

  useEffect(() => {
    void loadStudioStats();
  }, [loadStudioStats]);

  const handleOpenSession = async (sessionId: string) => {
    const api = typeof window !== 'undefined' ? window.bava : undefined;
    if (!api) return;
    try {
      const full = await api.getMentorHistorySession(sessionId);
      if (full) {
        onContinueSession(full);
      }
    } catch {
      // Ignore missing session.
    }
  };

  const windowsIntroPrompt =
    language === 'ru'
      ? 'Дай короткую инженерную карту архитектуры Windows NT (User Mode → Syscall → Kernel Mode → Hardware) и объясни, где в ней находится Windows Firewall (MpsSvc → BFE → WFP → TCP/IP).'
      : 'Give a concise engineering map of Windows NT architecture (User Mode → Syscall → Kernel Mode → Hardware) and explain where Windows Firewall (MpsSvc → BFE → WFP → TCP/IP) fits.';

  const networkIntroPrompt =
    language === 'ru'
      ? 'Помоги разобрать, как сетевой пакет проходит через стек Windows: от приложения и Winsock до tcpip.sys, NDIS и сетевого адаптера.'
      : 'Walk me through how a network packet travels through the Windows stack: from application and Winsock to tcpip.sys, NDIS, and the network adapter.';

  return (
    <Stack spacing={2.5} sx={{ pb: 8 }}>
      {/* Studio Hero Header */}
      <Card
        sx={{
          border: '1px solid',
          borderColor: tokens.border,
          background:
            resolvedTheme === 'dark'
              ? 'linear-gradient(135deg, rgba(56,139,253,0.10) 0%, rgba(236,34,139,0.08) 100%)'
              : 'linear-gradient(135deg, rgba(37,99,235,0.07) 0%, rgba(219,39,119,0.06) 100%)'
        }}
      >
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            alignItems={{ xs: 'flex-start', md: 'center' }}
            justifyContent="space-between"
            spacing={2}
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Chip
                  size="small"
                  label={t('studioHome.badge')}
                  color="primary"
                  variant="outlined"
                  sx={{ fontWeight: 700, fontSize: '0.7rem', height: 22 }}
                />
                {captureEnv && (
                  <Chip
                    size="small"
                    label={captureEnv.ready ? t('status.engineReady') : t('status.engineMissing')}
                    color={captureEnv.ready ? 'success' : 'warning'}
                    variant="outlined"
                    sx={{ fontWeight: 600, fontSize: '0.7rem', height: 22 }}
                  />
                )}
              </Stack>
              <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
                {t('studioHome.title')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 680 }}>
                {t('studioHome.subtitle')}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                variant="contained"
                size="small"
                startIcon={<SchoolOutlinedIcon fontSize="small" />}
                onClick={onOpenLearningTrack}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                {t('nav.learningTrack')}
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                size="small"
                startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
                onClick={() => onAskMentorPrompt(windowsIntroPrompt)}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                {t('studioHome.action.askMentor')}
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<TerminalOutlinedIcon fontSize="small" />}
                onClick={onOpenConsole}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                {t('nav.powershellConsole')}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Exploration Tracks */}
      <Box>
        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ fontWeight: 700, letterSpacing: '0.08em' }}
        >
          {t('studioHome.section.tracks')}
        </Typography>

        <Grid container spacing={2} sx={{ mt: 0.25 }}>
          {/* Track 1: Windows Architecture & Internals */}
          <Grid item xs={12} md={6}>
            <Card
              sx={{
                height: '100%',
                border: '1px solid',
                borderColor: tokens.border,
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <AccountTreeOutlinedIcon color="secondary" />
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {t('studioHome.track.windows.title')}
                    </Typography>
                  </Stack>
                  <Chip
                    size="small"
                    color="secondary"
                    variant="outlined"
                    label={t('studioHome.track.windows.stageBadge')}
                    sx={{ fontWeight: 600, fontSize: '0.68rem', height: 22 }}
                  />
                </Stack>

                <Typography variant="body2" color="text.secondary">
                  {t('studioHome.track.windows.desc')}
                </Typography>

                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Chip size="small" label="User / Kernel Mode" variant="outlined" />
                  <Chip size="small" label="Physical & Storage" variant="outlined" />
                  <Chip size="small" label="Windows Firewall (WFP)" variant="outlined" />
                </Stack>

                <Box sx={{ mt: 'auto', pt: 1 }}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="contained"
                      color="secondary"
                      startIcon={<AccountTreeOutlinedIcon fontSize="small" />}
                      onClick={onOpenWindowsExplorer}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      {t('studioHome.track.windows.ctaExplorer')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
                      onClick={() => onAskMentorPrompt(windowsIntroPrompt)}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('studioHome.track.windows.ctaMentor')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AdminPanelSettingsOutlinedIcon fontSize="small" />}
                      onClick={onOpenWindowsTools}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('nav.windowsTools')}
                    </Button>
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Track 2: Network & Protocol Stack */}
          <Grid item xs={12} md={6}>
            <Card
              sx={{
                height: '100%',
                border: '1px solid',
                borderColor: tokens.border,
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <HubOutlinedIcon color="primary" />
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {t('studioHome.track.network.title')}
                    </Typography>
                  </Stack>
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={t('studioHome.track.network.liveBadge')}
                    sx={{ fontWeight: 600, fontSize: '0.68rem', height: 22 }}
                  />
                </Stack>

                <Typography variant="body2" color="text.secondary">
                  {t('studioHome.track.network.desc')}
                </Typography>

                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Chip size="small" label="TCP/IP & Winsock" variant="outlined" />
                  <Chip size="small" label="Packet Capture (TShark)" variant="outlined" />
                  <Chip size="small" label="DNS / HTTP / TLS" variant="outlined" />
                </Stack>

                <Box sx={{ mt: 'auto', pt: 1 }}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<HubOutlinedIcon fontSize="small" />}
                      onClick={onOpenNetworkExplorer}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      {t('studioHome.track.network.ctaExplorer')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<LanOutlinedIcon fontSize="small" />}
                      onClick={() => onOpenNetworkLive('overview')}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('studioHome.track.network.ctaLive')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
                      onClick={() => onAskMentorPrompt(networkIntroPrompt)}
                      sx={{ textTransform: 'none' }}
                    >
                      {t('studioHome.track.network.ctaMentor')}
                    </Button>
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Live Lab Hubs */}
      <Box>
        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ fontWeight: 700, letterSpacing: '0.08em' }}
        >
          {t('studioHome.section.liveLab')}
        </Typography>

        <Grid container spacing={1.5} sx={{ mt: 0.25 }}>
          {[
            {
              id: 'network-live',
              icon: <LanOutlinedIcon color="primary" />,
              title: t('nav.networkLive'),
              desc: t('studioHome.lab.networkLiveDesc'),
              onClick: () => onOpenNetworkLive('overview')
            },
            {
              id: 'traffic-lab',
              icon: <RadarOutlinedIcon color="secondary" />,
              title: t('nav.trafficLab'),
              desc: t('studioHome.lab.trafficLabDesc'),
              onClick: () => onOpenTrafficLab('packets')
            },
            {
              id: 'lan-security',
              icon: <SecurityOutlinedIcon color="primary" />,
              title: t('nav.lanSecurity'),
              desc: t('studioHome.lab.lanSecurityDesc'),
              onClick: () => onOpenLanSecurity('scanner')
            },
            {
              id: 'windows-tools',
              icon: <AdminPanelSettingsOutlinedIcon color="secondary" />,
              title: t('nav.windowsTools'),
              desc: t('studioHome.lab.windowsToolsDesc'),
              onClick: onOpenWindowsTools
            }
          ].map((hub) => (
            <Grid item xs={12} sm={6} lg={3} key={hub.id}>
              <Card
                sx={{
                  height: '100%',
                  border: '1px solid',
                  borderColor: tokens.border
                }}
              >
                <CardActionArea onClick={hub.onClick} sx={{ height: '100%' }}>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {hub.icon}
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {hub.title}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {hub.desc}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* Recent Mentor Sessions & Knowledge Hub */}
      <Box>
        <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%', border: '1px solid', borderColor: tokens.border }}>
            <CardContent>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ mb: 1.25 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <HistoryOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    {t('studioHome.recentSessions.title')}
                  </Typography>
                </Stack>
                <Button
                  size="small"
                  onClick={() => onOpenKnowledgeHub('history')}
                  sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                >
                  {t('studioHome.recentSessions.viewAll')}
                </Button>
              </Stack>

              {recentSessions.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>
                  {t('studioHome.recentSessions.empty')}
                </Typography>
              ) : (
                <Stack divider={<Divider flexItem />} spacing={0.5}>
                  {recentSessions.map((session) => (
                    <Stack
                      key={session.id}
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      spacing={1}
                      sx={{ py: 0.75 }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                          {session.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {session.messageCount} {t('studioHome.recentSessions.messages')} ·{' '}
                          {new Date(session.updatedAt).toLocaleDateString()}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<ChatOutlinedIcon sx={{ fontSize: 15 }} />}
                        onClick={() => void handleOpenSession(session.id)}
                        sx={{ textTransform: 'none', flexShrink: 0 }}
                      >
                        {t('studioHome.recentSessions.resume')}
                      </Button>
                    </Stack>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%', border: '1px solid', borderColor: tokens.border }}>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: '100%' }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <AutoStoriesOutlinedIcon fontSize="small" color="secondary" />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {t('nav.knowledgeHub')}
                </Typography>
              </Stack>

              <Typography variant="body2" color="text.secondary">
                {t('studioHome.knowledge.desc')}
              </Typography>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  color="primary"
                  variant="outlined"
                  label={t('studioHome.knowledge.wikiChip', { count: wikiCount })}
                />
                <Chip
                  size="small"
                  color="secondary"
                  variant="outlined"
                  label={t('studioHome.knowledge.notesChip', { count: savedNotesCount })}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  label={t('studioHome.knowledge.commandsChip', { count: commandCount })}
                />
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 'auto' }}>
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => onOpenKnowledgeHub('wiki')}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  {t('knowledgeHub.tab.wiki')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => onOpenKnowledgeHub('commands')}
                  sx={{ textTransform: 'none' }}
                >
                  {t('knowledgeHub.tab.commands')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => onOpenKnowledgeHub('profile')}
                  sx={{ textTransform: 'none' }}
                >
                  {t('knowledgeHub.tab.profile')}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        </Grid>
      </Box>
    </Stack>
  );
}
