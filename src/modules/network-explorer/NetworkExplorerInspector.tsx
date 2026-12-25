import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import BuildOutlinedIcon from '@mui/icons-material/BuildOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { useI18n } from '../../renderer/i18n';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import { findNetworkNodeById } from '../../shared/networkExplorerData';
import type { NetworkExplorerNode } from '../../shared/networkExplorerTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { findArchNodeById } from '../../shared/windowsArchitectureData';
import type { LiveLabJumpTarget } from '../../shared/windowsArchitectureTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface NetworkExplorerInspectorProps {
  node: NetworkExplorerNode;
  resolvedTheme: ResolvedTheme;
  onSelectNetworkNode: (nodeId: string) => void;
  onJumpToWindowsNode: (windowsNodeId: string) => void;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
}

export function NetworkExplorerInspector({
  node,
  resolvedTheme,
  onSelectNetworkNode,
  onJumpToWindowsNode,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor
}: NetworkExplorerInspectorProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const [tab, setTab] = useState<'overview' | 'practice'>('overview');

  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);
  const title = loc(node.title);

  const askSimplePrompt =
    language === 'ru'
      ? `Объясни простыми словами и на инженерном примере, как работает «${node.title.ru}» (${node.title.en}), какие порты/заголовки использует и с чем его чаще всего путают.`
      : `Explain clearly with a practical engineering example how "${node.title.en}" works, what ports/headers it uses, and what it is commonly confused with.`;

  const askWindowsPrompt =
    language === 'ru'
      ? `Какие конкретно процессы, службы, драйверы и компоненты Windows отвечают за «${node.title.ru}» и как они взаимодействуют?`
      : `Which specific Windows processes, services, kernel drivers, and subsystems implement "${node.title.en}" and how do they interact?`;

  const askTroubleshootPrompt =
    language === 'ru'
      ? `Какие типовые сбои связаны с «${node.title.ru}» и какими безопасными read-only командами PowerShell/CMD их проверить на этом ПК?`
      : `What are common failures with "${node.title.en}" and which safe read-only PowerShell/CMD commands help diagnose them on this PC?`;

  return (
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
      {/* Inspector Header */}
      <Box
        sx={{
          p: 2,
          pb: 1.25,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor:
            resolvedTheme === 'dark' ? 'rgba(56,139,253,0.06)' : 'rgba(37,99,235,0.03)'
        }}
      >
        <Chip
          size="small"
          label={node.badge}
          color="primary"
          variant="outlined"
          sx={{ fontWeight: 700, fontSize: '0.68rem', height: 22 }}
        />
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 0.75, lineHeight: 1.25 }}>
          {title}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35 }}>
          {loc(node.shortSubtitle)}
        </Typography>

        {/* Contextual AI Mentor quick-ask buttons */}
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            startIcon={<AutoAwesomeOutlinedIcon sx={{ fontSize: 14 }} />}
            onClick={() => onAskMentor(askSimplePrompt)}
            sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25, px: 0.9 }}
          >
            {t('netExplorer.ai.explain')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AccountTreeOutlinedIcon sx={{ fontSize: 14 }} />}
            onClick={() => onAskMentor(askWindowsPrompt)}
            sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25, px: 0.9 }}
          >
            {t('netExplorer.ai.inWindows')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<BuildOutlinedIcon sx={{ fontSize: 14 }} />}
            onClick={() => onAskMentor(askTroubleshootPrompt)}
            sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25, px: 0.9 }}
          >
            {t('winExplorer.ai.troubleshoot')}
          </Button>
        </Stack>
      </Box>

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}>
        <Tabs
          value={tab}
          onChange={(_e, v: 'overview' | 'practice') => setTab(v)}
          sx={{ minHeight: 36 }}
        >
          <Tab
            value="overview"
            label={t('netExplorer.inspector.tabOverview')}
            sx={{ minHeight: 36, textTransform: 'none', fontWeight: 600, fontSize: '0.8rem' }}
          />
          <Tab
            value="practice"
            label={t('winExplorer.inspector.tabPractice')}
            sx={{ minHeight: 36, textTransform: 'none', fontWeight: 600, fontSize: '0.8rem' }}
          />
        </Tabs>
      </Box>

      {/* Body */}
      <CardContent sx={{ flex: 1, overflowY: 'auto', p: 2, '&:last-child': { pb: 2 } }}>
        {tab === 'overview' ? (
          <Stack spacing={1.75}>
            {/* Purpose */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                <InfoOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.purpose')}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.primary">
                {loc(node.purpose)}
              </Typography>
            </Box>

            {/* Key Protocol Details */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                <HubOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('netExplorer.section.details')}
                </Typography>
              </Stack>
              <Stack spacing={0.5}>
                {node.protocolDetails.map((detail) => (
                  <Typography
                    key={detail}
                    variant="caption"
                    sx={{
                      fontFamily: MONO_FONT,
                      px: 1,
                      py: 0.4,
                      borderRadius: 1,
                      bgcolor:
                        resolvedTheme === 'dark'
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(16,24,40,0.04)'
                    }}
                  >
                    {detail}
                  </Typography>
                ))}
              </Stack>
            </Box>

            {/* Common Confusions */}
            <Alert
              severity="warning"
              variant="outlined"
              icon={<WarningAmberOutlinedIcon fontSize="small" />}
              sx={{ py: 0.5 }}
            >
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.25 }}>
                {t('netExplorer.section.confusions')}
              </Typography>
              <Typography variant="caption">{loc(node.commonConfusions)}</Typography>
            </Alert>

            <Divider />

            {/* Direct Bridge -> Windows Architecture Explorer (Section 10) */}
            {node.windowsBridgeIds.length > 0 && (
              <Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                  <AccountTreeOutlinedIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('netExplorer.section.windowsBridge')}
                  </Typography>
                </Stack>
                <Stack spacing={0.65}>
                  {node.windowsBridgeIds.map((winId) => {
                    const winNode = findArchNodeById(winId);
                    if (!winNode) return null;
                    return (
                      <Button
                        key={winId}
                        size="small"
                        variant="outlined"
                        color="secondary"
                        endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                        onClick={() => onJumpToWindowsNode(winId)}
                        sx={{
                          justifyContent: 'space-between',
                          textTransform: 'none',
                          fontWeight: 600
                        }}
                      >
                        <span>
                          {loc(winNode.title)} ({winNode.badge})
                        </span>
                      </Button>
                    );
                  })}
                </Stack>
              </Box>
            )}

            {/* Related Network Nodes */}
            {node.relatedNodeIds.length > 0 && (
              <Box>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.6 }}
                >
                  {t('netExplorer.section.relatedProtocols')}
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {node.relatedNodeIds.map((relId) => {
                    const target = findNetworkNodeById(relId);
                    if (!target) return null;
                    return (
                      <Chip
                        key={relId}
                        size="small"
                        clickable
                        color="primary"
                        variant="outlined"
                        label={loc(target.title)}
                        onClick={() => onSelectNetworkNode(relId)}
                      />
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        ) : (
          <Stack spacing={1.75}>
            {/* Read-Only Commands */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                <TerminalOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.practice')}
                </Typography>
              </Stack>
              <Stack spacing={1}>
                {node.practiceCommands.map((cmd) => (
                  <Paper
                    key={cmd.id}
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
                        {loc(cmd.title)}
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<TerminalOutlinedIcon sx={{ fontSize: 14 }} />}
                        onClick={() =>
                          onOpenInConsole({
                            command: cmd.command,
                            shell: cmd.shell,
                            sourceTitle: loc(cmd.title)
                          })
                        }
                        sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0.15, px: 0.85 }}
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
                        fontSize: '0.71rem',
                        overflowX: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        bgcolor:
                          resolvedTheme === 'dark'
                            ? 'rgba(0,0,0,0.35)'
                            : 'rgba(15,23,42,0.05)'
                      }}
                    >
                      {cmd.command}
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      {loc(cmd.explanation)}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            </Box>

            {/* Live Lab Direct Jumps */}
            {node.liveLabLinks.length > 0 && (
              <Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                  <HubOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('netExplorer.section.liveLab')}
                  </Typography>
                </Stack>
                <Stack spacing={0.75}>
                  {node.liveLabLinks.map((link) => (
                    <Button
                      key={`${link.target}-${link.label.en}`}
                      size="small"
                      variant="outlined"
                      endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                      onClick={() => onOpenLiveLab(link.target)}
                      sx={{
                        justifyContent: 'space-between',
                        textTransform: 'none',
                        fontWeight: 600
                      }}
                    >
                      <span>{loc(link.label)}</span>
                    </Button>
                  ))}
                </Stack>
              </Box>
            )}

            <Divider />

            {/* Troubleshooting */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                <BuildOutlinedIcon sx={{ fontSize: 16, color: 'warning.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.troubleshooting')}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {loc(node.troubleshooting)}
              </Typography>
            </Box>

            {/* Enterprise */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                <BusinessOutlinedIcon sx={{ fontSize: 16, color: 'info.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.enterprise')}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {loc(node.enterpriseContext)}
              </Typography>
            </Box>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
