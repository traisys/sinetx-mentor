import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Grid,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import CorporateFareOutlinedIcon from '@mui/icons-material/CorporateFareOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { useI18n } from '../../renderer/i18n';
import type { AiMentorContext } from '../../shared/aiTypes';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import {
  NETWORK_STACK_LAYERS,
  findNetworkNodeById,
  getNetworkNodesForView
} from '../../shared/networkExplorerData';
import type {
  NetworkExplorerNode,
  NetworkExplorerViewMode
} from '../../shared/networkExplorerTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import type { LiveLabJumpTarget } from '../../shared/windowsArchitectureTypes';
import { NetworkExplorerInspector } from './NetworkExplorerInspector';

export interface NetworkExplorerViewProps {
  resolvedTheme: ResolvedTheme;
  initialFocusNodeId?: string | null;
  onConsumeFocusNode?: () => void;
  onJumpToWindowsNode: (windowsNodeId: string) => void;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
  onContextChange?: (ctx: AiMentorContext) => void;
}

export function NetworkExplorerView({
  resolvedTheme,
  initialFocusNodeId,
  onConsumeFocusNode,
  onJumpToWindowsNode,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor,
  onContextChange
}: NetworkExplorerViewProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);

  const [viewMode, setViewMode] = useState<NetworkExplorerViewMode>('stack');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('net-tcp');

  // Handle cross-module deep link from Windows Explorer -> Network Explorer
  useEffect(() => {
    if (!initialFocusNodeId) return;
    const target = findNetworkNodeById(initialFocusNodeId);
    if (target) {
      setViewMode(target.view);
      setSelectedNodeId(target.id);
    }
    onConsumeFocusNode?.();
  }, [initialFocusNodeId, onConsumeFocusNode]);

  const visibleNodes = useMemo(() => getNetworkNodesForView(viewMode), [viewMode]);

  const selectedNode: NetworkExplorerNode = useMemo(() => {
    const exact = findNetworkNodeById(selectedNodeId);
    if (exact && visibleNodes.some((n) => n.id === exact.id)) return exact;
    return visibleNodes[0] ?? findNetworkNodeById('net-tcp')!;
  }, [selectedNodeId, visibleNodes]);

  const relatedSet = useMemo(() => new Set(selectedNode.relatedNodeIds), [selectedNode]);

  // Sync structured network context to AI Mentor
  useEffect(() => {
    if (!onContextChange) return;
    onContextChange({
      domain: 'network',
      view: viewMode,
      level: viewMode === 'journey' ? 3 : 1,
      subsystemId: selectedNode.layer,
      subsystemTitle:
        viewMode === 'stack'
          ? 'TCP/IP & OSI Stack'
          : viewMode === 'journey'
            ? 'Packet Journey'
            : 'Enterprise & BavaNET Networking',
      componentId: selectedNode.id,
      componentTitle: loc(selectedNode.title),
      componentSummary: loc(selectedNode.shortSubtitle),
      relatedTechnologies: selectedNode.windowsBridgeIds
    });
  }, [language, onContextChange, selectedNode, viewMode]);

  const handleViewModeChange = (_e: unknown, next: NetworkExplorerViewMode | null) => {
    if (!next) return;
    setViewMode(next);
    const first = getNetworkNodesForView(next)[0];
    if (first) setSelectedNodeId(first.id);
  };

  const handleSelectAnyNode = (nodeId: string) => {
    const target = findNetworkNodeById(nodeId);
    if (!target) return;
    setViewMode(target.view);
    setSelectedNodeId(target.id);
  };

  const layerAccentBorder = (accent: 'primary' | 'secondary' | 'info' | 'warning') => {
    if (resolvedTheme === 'dark') {
      switch (accent) {
        case 'primary':
          return 'rgba(96, 165, 250, 0.50)';
        case 'secondary':
          return 'rgba(167, 139, 250, 0.48)';
        case 'info':
          return 'rgba(56, 189, 248, 0.45)';
        case 'warning':
          return 'rgba(251, 191, 36, 0.42)';
      }
    }
    switch (accent) {
      case 'primary':
        return 'rgba(37, 99, 235, 0.55)';
      case 'secondary':
        return 'rgba(124, 58, 237, 0.50)';
      case 'info':
        return 'rgba(2, 132, 199, 0.50)';
      case 'warning':
        return 'rgba(217, 119, 6, 0.50)';
    }
  };

  const renderNodeCard = (node: NetworkExplorerNode, compact = false) => {
    const isSelected = node.id === selectedNode.id;
    const isRelated = !isSelected && relatedSet.has(node.id);

    return (
      <Card
        key={node.id}
        sx={{
          height: '100%',
          border: isSelected ? '1.5px solid' : isRelated ? '1px dashed' : '1px solid',
          borderColor: isSelected
            ? resolvedTheme === 'dark'
              ? 'rgba(96, 165, 250, 0.78)'
              : 'primary.main'
            : isRelated
              ? resolvedTheme === 'dark'
                ? 'rgba(147, 197, 253, 0.36)'
                : 'rgba(37, 99, 235, 0.32)'
              : tokens.border,
          bgcolor: isSelected
            ? resolvedTheme === 'dark'
              ? 'rgba(59, 130, 246, 0.12)'
              : 'rgba(37, 99, 235, 0.07)'
            : isRelated
              ? resolvedTheme === 'dark'
                ? 'rgba(255, 255, 255, 0.025)'
                : 'rgba(37, 99, 235, 0.025)'
              : 'background.paper',
          transition: 'border-color 140ms ease, background-color 140ms ease'
        }}
      >
        <CardActionArea
          onClick={() => setSelectedNodeId(node.id)}
          sx={{ height: '100%', alignItems: 'flex-start', display: 'flex' }}
        >
          <CardContent sx={{ p: compact ? 1.25 : 1.5, width: '100%', '&:last-child': { pb: compact ? 1.25 : 1.5 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
              <Chip
                size="small"
                label={node.badge}
                color={isSelected ? 'primary' : 'default'}
                variant="outlined"
                sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }}
              />
              {isRelated && (
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.65rem',
                    fontWeight: 600,
                    color: resolvedTheme === 'dark' ? '#93c5fd' : 'primary.main'
                  }}
                >
                  {t('winExplorer.relatedBadge')}
                </Typography>
              )}
            </Stack>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
              {loc(node.title)}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 0.35, lineHeight: 1.35 }}
            >
              {loc(node.shortSubtitle)}
            </Typography>
          </CardContent>
        </CardActionArea>
      </Card>
    );
  };

  return (
    <Stack spacing={1.5} sx={{ height: '100%', minHeight: 0 }}>
      {/* Header & View Switcher */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'flex-start', md: 'center' }}
        justifyContent="space-between"
        spacing={1.25}
        sx={{ flexShrink: 0 }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {t('netExplorer.title')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {t('netExplorer.subtitle')}
          </Typography>
        </Box>

        <ToggleButtonGroup
          size="small"
          exclusive
          value={viewMode}
          onChange={handleViewModeChange}
          aria-label={t('netExplorer.viewSwitcherAria')}
          sx={{
            '& .MuiToggleButton-root': {
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.78rem',
              px: 1.25,
              py: 0.5,
              gap: 0.6
            }
          }}
        >
          <ToggleButton value="stack">
            <LayersOutlinedIcon sx={{ fontSize: 16 }} />
            {t('netExplorer.view.stack')}
          </ToggleButton>
          <ToggleButton value="journey">
            <RouteOutlinedIcon sx={{ fontSize: 16 }} />
            {t('netExplorer.view.journey')}
          </ToggleButton>
          <ToggleButton value="enterprise">
            <CorporateFareOutlinedIcon sx={{ fontSize: 16 }} />
            {t('netExplorer.view.enterprise')}
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {/* Main Split Workspace */}
      <Grid container spacing={1.75} sx={{ flex: 1, minHeight: 0 }}>
        <Grid
          item
          xs={12}
          lg={7}
          sx={{
            height: { lg: '100%' },
            overflowY: { lg: 'auto' },
            pr: { lg: 0.5 },
            pb: 8
          }}
        >
          {viewMode === 'stack' && (
            <Stack spacing={1.25}>
              {NETWORK_STACK_LAYERS.map((layer, idx) => {
                const layerNodes = visibleNodes.filter((n) => n.layer === layer.id);
                if (layerNodes.length === 0) return null;
                return (
                  <Box key={layer.id}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        borderColor: tokens.border,
                        borderLeft: '3px solid',
                        borderLeftColor: layerAccentBorder(layer.accent)
                      }}
                    >
                      <Stack
                        direction="row"
                        alignItems="baseline"
                        justifyContent="space-between"
                        flexWrap="wrap"
                        gap={0.5}
                        sx={{ mb: 1 }}
                      >
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {loc(layer.title)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {loc(layer.subtitle)}
                        </Typography>
                      </Stack>
                      <Grid container spacing={1.1}>
                        {layerNodes.map((node) => (
                          <Grid item xs={12} sm={6} key={node.id}>
                            {renderNodeCard(node, true)}
                          </Grid>
                        ))}
                      </Grid>
                    </Paper>
                    {idx < NETWORK_STACK_LAYERS.length - 1 && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.25 }}>
                        <ArrowDownwardIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Stack>
          )}

          {viewMode === 'journey' && (
            <Stack spacing={1.1}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="caption">{t('netExplorer.journey.hint')}</Typography>
              </Alert>
              {visibleNodes.map((node, idx) => (
                <Box key={node.id}>
                  {renderNodeCard(node, true)}
                  {idx < visibleNodes.length - 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.2 }}>
                      <ArrowDownwardIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                    </Box>
                  )}
                </Box>
              ))}
            </Stack>
          )}

          {viewMode === 'enterprise' && (
            <Stack spacing={1.25}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="caption">{t('netExplorer.enterprise.hint')}</Typography>
              </Alert>
              <Grid container spacing={1.25}>
                {visibleNodes.map((node) => (
                  <Grid item xs={12} sm={6} key={node.id}>
                    {renderNodeCard(node)}
                  </Grid>
                ))}
              </Grid>
            </Stack>
          )}
        </Grid>

        {/* Right Inspector */}
        <Grid item xs={12} lg={5} sx={{ height: { lg: '100%' } }}>
          <NetworkExplorerInspector
            node={selectedNode}
            resolvedTheme={resolvedTheme}
            onSelectNetworkNode={handleSelectAnyNode}
            onJumpToWindowsNode={onJumpToWindowsNode}
            onOpenLiveLab={onOpenLiveLab}
            onOpenInConsole={onOpenInConsole}
            onAskMentor={onAskMentor}
          />
        </Grid>
      </Grid>
    </Stack>
  );
}
