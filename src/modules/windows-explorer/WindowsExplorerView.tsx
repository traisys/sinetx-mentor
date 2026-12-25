import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Grid,
  Link,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import FolderSpecialOutlinedIcon from '@mui/icons-material/FolderSpecialOutlined';
import MemoryOutlinedIcon from '@mui/icons-material/MemoryOutlined';
import ZoomInOutlinedIcon from '@mui/icons-material/ZoomInOutlined';
import { useI18n } from '../../renderer/i18n';
import type { AiMentorContext } from '../../shared/aiTypes';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';
import {
  ARCHITECTURE_LAYERS,
  findArchNodeById,
  getNodesForView
} from '../../shared/windowsArchitectureData';
import type {
  LiveLabJumpTarget,
  WindowsArchNode,
  WindowsExplorerViewMode
} from '../../shared/windowsArchitectureTypes';
import { WindowsArchInspector } from './WindowsArchInspector';

export interface WindowsExplorerViewProps {
  resolvedTheme: ResolvedTheme;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
  onContextChange?: (ctx: AiMentorContext) => void;
}

export function WindowsExplorerView({
  resolvedTheme,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor,
  onContextChange
}: WindowsExplorerViewProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);

  const [viewMode, setViewMode] = useState<WindowsExplorerViewMode>('architecture');
  const [drillParentId, setDrillParentId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('security-srm');

  const activeParentNode = useMemo(
    () => (drillParentId ? findArchNodeById(drillParentId) ?? null : null),
    [drillParentId]
  );

  const visibleNodes = useMemo(
    () => getNodesForView(viewMode, viewMode === 'architecture' ? (drillParentId ?? undefined) : undefined),
    [viewMode, drillParentId]
  );

  const selectedNode: WindowsArchNode = useMemo(() => {
    const exact = findArchNodeById(selectedNodeId);
    if (exact && visibleNodes.some((n) => n.id === exact.id)) return exact;
    return visibleNodes[0] ?? findArchNodeById('user-apps')!;
  }, [selectedNodeId, visibleNodes]);

  const relatedSet = useMemo(
    () => new Set(selectedNode.relatedNodeIds),
    [selectedNode]
  );

  // Sync structured context to AI Mentor whenever selection or level changes
  useEffect(() => {
    if (!onContextChange) return;
    onContextChange({
      domain: 'windows',
      view: viewMode,
      level: drillParentId ? 2 : 1,
      subsystemId: activeParentNode?.id ?? selectedNode.id,
      subsystemTitle: activeParentNode ? loc(activeParentNode.title) : loc(selectedNode.title),
      componentId: selectedNode.id,
      componentTitle: loc(selectedNode.title),
      componentSummary: loc(selectedNode.shortSubtitle),
      relatedTechnologies: selectedNode.networkLinks?.map((l) => l.technology)
    });
  }, [activeParentNode, drillParentId, language, onContextChange, selectedNode, viewMode]);

  const handleViewModeChange = (_e: unknown, next: WindowsExplorerViewMode | null) => {
    if (!next) return;
    setViewMode(next);
    setDrillParentId(null);
    const first = getNodesForView(next)[0];
    if (first) setSelectedNodeId(first.id);
  };

  const handleDrillDown = (nodeId: string) => {
    const children = getNodesForView('architecture', nodeId);
    if (children.length === 0) return;
    setViewMode('architecture');
    setDrillParentId(nodeId);
    setSelectedNodeId(children[0].id);
  };

  const handleSelectAnyNode = (nodeId: string) => {
    const target = findArchNodeById(nodeId);
    if (!target) return;
    setViewMode(target.view);
    setDrillParentId(target.parentId ?? null);
    setSelectedNodeId(target.id);
  };

  const renderNodeCard = (node: WindowsArchNode, compact = false) => {
    const isSelected = node.id === selectedNode.id;
    const isRelated = !isSelected && relatedSet.has(node.id);

    return (
      <Card
        key={node.id}
        sx={{
          height: '100%',
          border: '1.5px solid',
          borderColor: isSelected
            ? 'primary.main'
            : isRelated
              ? 'secondary.main'
              : tokens.border,
          bgcolor: isSelected
            ? resolvedTheme === 'dark'
              ? 'rgba(56,139,253,0.14)'
              : 'rgba(37,99,235,0.08)'
            : isRelated
              ? resolvedTheme === 'dark'
                ? 'rgba(236,34,139,0.08)'
                : 'rgba(219,39,119,0.05)'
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
                color={isSelected ? 'primary' : isRelated ? 'secondary' : 'default'}
                variant={isSelected ? 'filled' : 'outlined'}
                sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }}
              />
              {node.hasDrilldown && (
                <Chip
                  size="small"
                  icon={<ZoomInOutlinedIcon sx={{ fontSize: '13px !important' }} />}
                  label="L2"
                  color="secondary"
                  variant="outlined"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    handleDrillDown(node.id);
                  }}
                  sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, cursor: 'pointer' }}
                />
              )}
              {isRelated && !node.hasDrilldown && (
                <Typography variant="caption" color="secondary.main" sx={{ fontSize: '0.65rem', fontWeight: 700 }}>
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
            {node.mappedSubsystems && node.mappedSubsystems.length > 0 && (
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                {node.mappedSubsystems.slice(0, 3).map((sub) => (
                  <Chip
                    key={sub}
                    size="small"
                    label={sub}
                    variant="outlined"
                    sx={{ height: 18, fontSize: '0.62rem' }}
                  />
                ))}
              </Stack>
            )}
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
            {t('winExplorer.title')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {t('winExplorer.subtitle')}
          </Typography>
        </Box>

        <ToggleButtonGroup
          size="small"
          exclusive
          value={viewMode}
          onChange={handleViewModeChange}
          aria-label={t('winExplorer.viewSwitcherAria')}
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
          <ToggleButton value="architecture">
            <AccountTreeOutlinedIcon sx={{ fontSize: 16 }} />
            {t('winExplorer.view.architecture')}
          </ToggleButton>
          <ToggleButton value="physical">
            <MemoryOutlinedIcon sx={{ fontSize: 16 }} />
            {t('winExplorer.view.physical')}
          </ToggleButton>
          <ToggleButton value="filesystem">
            <FolderSpecialOutlinedIcon sx={{ fontSize: 16 }} />
            {t('winExplorer.view.filesystem')}
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {/* Breadcrumbs Bar (Level 1 ↔ Level 2 Navigation) */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{
          px: 1.25,
          py: 0.65,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: tokens.border,
          bgcolor:
            resolvedTheme === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(15,23,42,0.02)',
          flexShrink: 0
        }}
      >
        <Breadcrumbs aria-label="Architecture navigation" sx={{ fontSize: '0.8rem' }}>
          <Link
            component="button"
            type="button"
            underline="hover"
            color={activeParentNode ? 'text.secondary' : 'text.primary'}
            onClick={() => {
              setDrillParentId(null);
              const first = getNodesForView(viewMode)[0];
              if (first) setSelectedNodeId(first.id);
            }}
            sx={{ fontWeight: activeParentNode ? 500 : 700, fontSize: '0.8rem' }}
          >
            {viewMode === 'architecture'
              ? t('winExplorer.breadcrumb.overview')
              : viewMode === 'physical'
                ? t('winExplorer.view.physical')
                : t('winExplorer.view.filesystem')}
          </Link>
          {activeParentNode && (
            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.8rem', color: 'secondary.main' }}>
              {loc(activeParentNode.title)}
            </Typography>
          )}
        </Breadcrumbs>

        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            size="small"
            variant="outlined"
            color={activeParentNode ? 'secondary' : 'primary'}
            label={activeParentNode ? 'Level 2 · Subsystem' : 'Level 1 · Map'}
            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
          />
          {activeParentNode && (
            <Button
              size="small"
              startIcon={<ArrowBackIcon sx={{ fontSize: 15 }} />}
              onClick={() => {
                const parent = activeParentNode.id;
                setDrillParentId(null);
                setSelectedNodeId(parent);
              }}
              sx={{ textTransform: 'none', py: 0.15, fontSize: '0.76rem' }}
            >
              {t('winExplorer.backToOverview')}
            </Button>
          )}
        </Stack>
      </Stack>

      {/* Main Split Workspace: Left Interactive Map (7 cols) + Right 8-Section Inspector (5 cols) */}
      <Grid container spacing={1.75} sx={{ flex: 1, minHeight: 0 }}>
        {/* Left Interactive Map */}
        <Grid
          item
          xs={12}
          lg={7}
          sx={{
            height: { lg: '100%' },
            overflowY: { lg: 'auto' },
            pr: { lg: 0.5 }
          }}
        >
          {viewMode === 'architecture' && !activeParentNode && (
            <Stack spacing={1.25}>
              {ARCHITECTURE_LAYERS.map((layer, layerIdx) => {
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
                        borderLeft: '4px solid',
                        borderLeftColor: `${layer.accent}.main`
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
                          <Grid
                            item
                            xs={12}
                            sm={layerNodes.length === 1 ? 12 : 6}
                            key={node.id}
                          >
                            {renderNodeCard(node, true)}
                          </Grid>
                        ))}
                      </Grid>
                    </Paper>
                    {layerIdx < ARCHITECTURE_LAYERS.length - 1 && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.25 }}>
                        <ArrowDownwardIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
                      </Box>
                    )}
                  </Box>
                );
              })}

              <Typography variant="caption" color="text.secondary" sx={{ px: 0.5 }}>
                {t('winExplorer.simplifiedModelNote')}
              </Typography>
            </Stack>
          )}

          {viewMode === 'architecture' && activeParentNode && (
            <Stack spacing={1.5}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {loc(activeParentNode.title)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {loc(activeParentNode.purpose)}
                </Typography>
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

          {viewMode === 'physical' && (
            <Stack spacing={1.25}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="caption">
                  {t('winExplorer.physical.chainHint')}
                </Typography>
              </Alert>

              {/* Hardware / Firmware Foundation */}
              {visibleNodes
                .filter((n) => n.layer === 'hardware')
                .map((node) => (
                  <Box key={node.id}>{renderNodeCard(node)}</Box>
                ))}

              <Typography
                variant="overline"
                color="text.secondary"
                sx={{ fontWeight: 700, letterSpacing: '0.08em', pt: 0.5 }}
              >
                {t('winExplorer.physical.storageChainTitle')}
              </Typography>

              {/* 5-step vertical Storage Hierarchy Chain */}
              {visibleNodes
                .filter((n) => n.layer === 'storage-chain')
                .map((node, idx, arr) => (
                  <Box key={node.id}>
                    {renderNodeCard(node, true)}
                    {idx < arr.length - 1 && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.25 }}>
                        <ArrowDownwardIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                      </Box>
                    )}
                  </Box>
                ))}
            </Stack>
          )}

          {viewMode === 'filesystem' && (
            <Stack spacing={1.25}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="caption">
                  {t('winExplorer.filesystem.hint')}
                </Typography>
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

        {/* Right 8-Section Inspector Panel */}
        <Grid item xs={12} lg={5} sx={{ height: { lg: '100%' } }}>
          <WindowsArchInspector
            node={selectedNode}
            resolvedTheme={resolvedTheme}
            onSelectNode={handleSelectAnyNode}
            onDrillDown={handleDrillDown}
            onOpenLiveLab={onOpenLiveLab}
            onOpenInConsole={onOpenInConsole}
            onAskMentor={onAskMentor}
          />
        </Grid>
      </Grid>
    </Stack>
  );
}
