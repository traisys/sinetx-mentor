import { useState } from 'react';
import {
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
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import ZoomInOutlinedIcon from '@mui/icons-material/ZoomInOutlined';
import { useI18n } from '../../renderer/i18n';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import { findNetworkNodesBridgingWindowsId } from '../../shared/networkExplorerData';
import { findArchNodeById } from '../../shared/windowsArchitectureData';
import type {
  LiveLabJumpTarget,
  WindowsArchNode
} from '../../shared/windowsArchitectureTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface WindowsArchInspectorProps {
  node: WindowsArchNode;
  resolvedTheme: ResolvedTheme;
  onSelectNode: (nodeId: string) => void;
  onDrillDown?: (nodeId: string) => void;
  onJumpToNetworkNode?: (networkNodeId: string) => void;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
}

export function WindowsArchInspector({
  node,
  resolvedTheme,
  onSelectNode,
  onDrillDown,
  onJumpToNetworkNode,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor
}: WindowsArchInspectorProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const [tab, setTab] = useState<'overview' | 'practice'>('overview');
  const bridgedNetworkNodes = findNetworkNodesBridgingWindowsId(node.id);

  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);
  const title = loc(node.title);

  const askRolePrompt =
    language === 'ru'
      ? `Объясни подробно и наглядно, как устроен компонент «${node.title.ru}» (${node.title.en}) в Windows, зачем он нужен и какие процессы/драйверы за него отвечают.`
      : `Explain clearly how "${node.title.en}" works inside Windows, why it exists, and which processes, services, or drivers power it.`;

  const askNetworkPrompt =
    language === 'ru'
      ? `Как «${node.title.ru}» связан с сетевыми технологиями, трафиком, портами или диагностикой сети в Windows?`
      : `How does "${node.title.en}" interact with networking protocols, traffic, sockets, or network troubleshooting in Windows?`;

  const askTroubleshootPrompt =
    language === 'ru'
      ? `Какие типовые неисправности возникают в «${node.title.ru}» на реальных рабочих станциях и серверах, и как их пошагово локализовать безопасными read-only командами?`
      : `What are common real-world failures in "${node.title.en}" on workstations/servers, and how do you isolate them step by step with safe read-only commands?`;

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
            resolvedTheme === 'dark' ? 'rgba(56,139,253,0.05)' : 'rgba(37,99,235,0.03)'
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Chip
            size="small"
            label={node.badge}
            color="primary"
            variant="outlined"
            sx={{ fontWeight: 700, fontSize: '0.68rem', height: 22 }}
          />
          {node.hasDrilldown && onDrillDown && (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<ZoomInOutlinedIcon sx={{ fontSize: 15 }} />}
              onClick={() => onDrillDown(node.id)}
              sx={{ textTransform: 'none', fontWeight: 600, py: 0.25 }}
            >
              {t('winExplorer.drillDown')}
            </Button>
          )}
        </Stack>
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
            onClick={() => onAskMentor(askRolePrompt)}
            sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25, px: 0.9 }}
          >
            {t('winExplorer.ai.explainRole')}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<HubOutlinedIcon sx={{ fontSize: 14 }} />}
            onClick={() => onAskMentor(askNetworkPrompt)}
            sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0.25, px: 0.9 }}
          >
            {t('winExplorer.ai.networkLink')}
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

      {/* Tabs: Overview vs Connections & Practice */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}>
        <Tabs
          value={tab}
          onChange={(_e, v: 'overview' | 'practice') => setTab(v)}
          sx={{ minHeight: 36 }}
        >
          <Tab
            value="overview"
            label={t('winExplorer.inspector.tabOverview')}
            sx={{ minHeight: 36, textTransform: 'none', fontWeight: 600, fontSize: '0.8rem' }}
          />
          <Tab
            value="practice"
            label={t('winExplorer.inspector.tabPractice')}
            sx={{ minHeight: 36, textTransform: 'none', fontWeight: 600, fontSize: '0.8rem' }}
          />
        </Tabs>
      </Box>

      {/* Scrollable Body */}
      <CardContent sx={{ flex: 1, overflowY: 'auto', p: 2, '&:last-child': { pb: 9 } }}>
        {tab === 'overview' ? (
          <Stack spacing={1.75}>
            {/* 1. Purpose */}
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

            {/* 2. Architectural Position */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                <LayersOutlinedIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.position')}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {loc(node.architecturalPosition)}
              </Typography>
            </Box>

            {/* Mapped Subsystems (File System View highlight) */}
            {node.mappedSubsystems && node.mappedSubsystems.length > 0 && (
              <Box>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.6 }}
                >
                  {t('winExplorer.section.mappedSubsystems')}
                </Typography>
                <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                  {node.mappedSubsystems.map((sub) => (
                    <Chip key={sub} size="small" label={sub} color="secondary" variant="outlined" />
                  ))}
                </Stack>
              </Box>
            )}

            <Divider />

            {/* 3. Internal Components */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                <AccountTreeOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.components')}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                {node.components.map((comp) => (
                  <Chip
                    key={comp}
                    size="small"
                    label={comp}
                    variant="outlined"
                    sx={{ fontFamily: MONO_FONT, fontSize: '0.72rem' }}
                  />
                ))}
              </Stack>
            </Box>

            {/* 4. Physical Locations */}
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                <FolderOutlinedIcon sx={{ fontSize: 16, color: 'warning.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('winExplorer.section.locations')}
                </Typography>
              </Stack>
              <Stack spacing={0.5}>
                {node.fileLocations.map((pathStr) => (
                  <Typography
                    key={pathStr}
                    variant="caption"
                    sx={{
                      fontFamily: MONO_FONT,
                      px: 1,
                      py: 0.4,
                      borderRadius: 1,
                      bgcolor:
                        resolvedTheme === 'dark'
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(16,24,40,0.04)',
                      wordBreak: 'break-all'
                    }}
                  >
                    {pathStr}
                  </Typography>
                ))}
              </Stack>
            </Box>

            <Divider />

            {/* 5. Related Architecture Nodes */}
            {node.relatedNodeIds.length > 0 && (
              <Box>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.6 }}
                >
                  {t('winExplorer.section.interactions')}
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {node.relatedNodeIds.map((relId) => {
                    const targetNode = findArchNodeById(relId);
                    if (!targetNode) return null;
                    return (
                      <Chip
                        key={relId}
                        size="small"
                        clickable
                        color="primary"
                        variant="outlined"
                        label={loc(targetNode.title)}
                        onClick={() => onSelectNode(relId)}
                      />
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        ) : (
          <Stack spacing={1.75}>
            {/* 6. Practical Read-Only Commands */}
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

            {/* Cross-links to Network Explorer (Section 10 Reverse Bridge) */}
            {bridgedNetworkNodes.length > 0 && onJumpToNetworkNode && (
              <Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                  <HubOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('winExplorer.section.networkExplorerBridge')}
                  </Typography>
                </Stack>
                <Stack spacing={0.65}>
                  {bridgedNetworkNodes.slice(0, 4).map((netNode) => (
                    <Button
                      key={netNode.id}
                      size="small"
                      variant="outlined"
                      color="primary"
                      endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                      onClick={() => onJumpToNetworkNode(netNode.id)}
                      sx={{
                        justifyContent: 'space-between',
                        textTransform: 'none',
                        fontWeight: 600
                      }}
                    >
                      <span>
                        {loc(netNode.title)} ({netNode.badge})
                      </span>
                    </Button>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Cross-links to Live Lab / Networking */}
            {node.networkLinks && node.networkLinks.length > 0 && (
              <Box>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.6 }}>
                  <HubOutlinedIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('winExplorer.section.networkLinks')}
                  </Typography>
                </Stack>
                <Stack spacing={0.75}>
                  {node.networkLinks.map((link) => (
                    <Button
                      key={`${link.target}-${link.technology}`}
                      size="small"
                      variant="outlined"
                      color="secondary"
                      endIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 14 }} />}
                      onClick={() => onOpenLiveLab(link.target)}
                      sx={{
                        justifyContent: 'space-between',
                        textTransform: 'none',
                        fontWeight: 600
                      }}
                    >
                      <span>
                        {link.technology} — {loc(link.label)}
                      </span>
                    </Button>
                  ))}
                </Stack>
              </Box>
            )}

            <Divider />

            {/* 7. Troubleshooting */}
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

            {/* 8. Enterprise Usage */}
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
