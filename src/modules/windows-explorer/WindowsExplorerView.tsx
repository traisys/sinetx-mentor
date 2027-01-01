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
  FirewallLiveCheckSnapshot,
  LiveLabJumpTarget,
  SubsystemLiveCheckKind,
  SubsystemLiveCheckSnapshot,
  WindowsArchNode,
  WindowsExplorerViewMode
} from '../../shared/windowsArchitectureTypes';
import { FirewallLiveCheckCard } from './FirewallLiveCheckCard';
import { SubsystemLiveCheckCard } from './SubsystemLiveCheckCard';
import { WindowsArchInspector } from './WindowsArchInspector';

const SUBSYSTEM_FLOW_CONFIG: Record<
  string,
  {
    kind: SubsystemLiveCheckKind;
    flowTitleKey: string;
    flowNoteKey: string;
    liveTitleKey: string;
    liveSubtitleKey: string;
    arrowColor: string;
  }
> = {
  'system-services': {
    kind: 'services',
    flowTitleKey: 'winExplorer.servicesFlow.title',
    flowNoteKey: 'winExplorer.servicesFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.servicesTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.servicesSubtitle',
    arrowColor: 'primary.main'
  },
  'networking-stack': {
    kind: 'networking',
    flowTitleKey: 'winExplorer.networkFlow.title',
    flowNoteKey: 'winExplorer.networkFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.networkingTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.networkingSubtitle',
    arrowColor: 'primary.main'
  },
  'phys-firmware': {
    kind: 'boot',
    flowTitleKey: 'winExplorer.bootFlow.title',
    flowNoteKey: 'winExplorer.bootFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.bootTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.bootSubtitle',
    arrowColor: 'warning.main'
  },
  'exec-mem': {
    kind: 'memory',
    flowTitleKey: 'winExplorer.memoryFlow.title',
    flowNoteKey: 'winExplorer.memoryFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.memoryTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.memorySubtitle',
    arrowColor: 'info.main'
  },
  'exec-io': {
    kind: 'storage',
    flowTitleKey: 'winExplorer.storageFlow.title',
    flowNoteKey: 'winExplorer.storageFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.storageTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.storageSubtitle',
    arrowColor: 'info.main'
  },
  'exec-cfg': {
    kind: 'registry',
    flowTitleKey: 'winExplorer.registryFlow.title',
    flowNoteKey: 'winExplorer.registryFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.registryTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.registrySubtitle',
    arrowColor: 'info.main'
  },
  'sec-lsass': {
    kind: 'security',
    flowTitleKey: 'winExplorer.securityFlow.title',
    flowNoteKey: 'winExplorer.securityFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.securityTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.securitySubtitle',
    arrowColor: 'secondary.main'
  },
  'sec-event-audit': {
    kind: 'eventlog',
    flowTitleKey: 'winExplorer.eventlogFlow.title',
    flowNoteKey: 'winExplorer.eventlogFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.eventlogTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.eventlogSubtitle',
    arrowColor: 'primary.main'
  },
  'fs-winsxs': {
    kind: 'updates',
    flowTitleKey: 'winExplorer.updatesFlow.title',
    flowNoteKey: 'winExplorer.updatesFlow.note',
    liveTitleKey: 'winExplorer.liveCheck.updatesTitle',
    liveSubtitleKey: 'winExplorer.liveCheck.updatesSubtitle',
    arrowColor: 'warning.main'
  }
};

export interface WindowsExplorerViewProps {
  resolvedTheme: ResolvedTheme;
  initialFocusNodeId?: string | null;
  onConsumeFocusNode?: () => void;
  onJumpToNetworkNode?: (networkNodeId: string) => void;
  onOpenLiveLab: (target: LiveLabJumpTarget) => void;
  onOpenInConsole: (payload: ConsolePrefillPayload) => void;
  onAskMentor: (prompt: string) => void;
  onContextChange?: (ctx: AiMentorContext) => void;
}

export function WindowsExplorerView({
  resolvedTheme,
  initialFocusNodeId,
  onConsumeFocusNode,
  onJumpToNetworkNode,
  onOpenLiveLab,
  onOpenInConsole,
  onAskMentor,
  onContextChange
}: WindowsExplorerViewProps) {
  const { language, t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const loc = (text: { en: string; ru: string }) => (language === 'ru' ? text.ru : text.en);

  const [viewMode, setViewMode] = useState<WindowsExplorerViewMode>('architecture');
  const [drillPath, setDrillPath] = useState<string[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('security-srm');
  const [liveFirewallSnapshot, setLiveFirewallSnapshot] =
    useState<FirewallLiveCheckSnapshot | null>(null);
  const [liveSubsystemSnapshot, setLiveSubsystemSnapshot] =
    useState<SubsystemLiveCheckSnapshot | null>(null);

  const drillParentId = drillPath.length > 0 ? drillPath[drillPath.length - 1] : null;
  const currentLevel = drillPath.length + 1;

  const activeParentNode = useMemo(
    () => (drillParentId ? findArchNodeById(drillParentId) ?? null : null),
    [drillParentId]
  );

  const drillAncestors = useMemo(
    () =>
      drillPath
        .map((id) => findArchNodeById(id))
        .filter((n): n is WindowsArchNode => Boolean(n)),
    [drillPath]
  );

  const visibleNodes = useMemo(
    () => getNodesForView(viewMode, drillParentId ?? undefined),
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

  const activeFlowConfig = drillParentId ? SUBSYSTEM_FLOW_CONFIG[drillParentId] : undefined;

  // Sync structured context to AI Mentor whenever selection, level, or live snapshot changes
  useEffect(() => {
    if (!onContextChange) return;
    const activeLiveOutput =
      drillParentId === 'sec-firewall' && liveFirewallSnapshot?.ok
        ? liveFirewallSnapshot.rawSummaryText
        : liveSubsystemSnapshot?.ok &&
            activeFlowConfig &&
            liveSubsystemSnapshot.kind === activeFlowConfig.kind
          ? liveSubsystemSnapshot.rawSummaryText
          : undefined;

    onContextChange({
      domain: 'windows',
      view: viewMode,
      level: activeLiveOutput ? 4 : currentLevel,
      subsystemId: activeParentNode?.id ?? selectedNode.id,
      subsystemTitle: activeParentNode ? loc(activeParentNode.title) : loc(selectedNode.title),
      componentId: selectedNode.id,
      componentTitle: loc(selectedNode.title),
      componentSummary: loc(selectedNode.shortSubtitle),
      relatedTechnologies: selectedNode.networkLinks?.map((l) => l.technology),
      liveCheckOutput: activeLiveOutput
    });
  }, [
    activeFlowConfig,
    activeParentNode,
    currentLevel,
    drillParentId,
    language,
    liveFirewallSnapshot,
    liveSubsystemSnapshot,
    onContextChange,
    selectedNode,
    viewMode
  ]);

  const handleViewModeChange = (_e: unknown, next: WindowsExplorerViewMode | null) => {
    if (!next) return;
    setViewMode(next);
    setDrillPath([]);
    const first = getNodesForView(next)[0];
    if (first) setSelectedNodeId(first.id);
  };

  const buildPathForParent = (parentId: string | undefined): string[] => {
    const chain: string[] = [];
    let cur = parentId;
    while (cur) {
      chain.unshift(cur);
      cur = findArchNodeById(cur)?.parentId;
    }
    return chain;
  };

  const handleDrillDown = (nodeId: string) => {
    const parent = findArchNodeById(nodeId);
    if (!parent) return;
    const children = getNodesForView(parent.view, nodeId);
    if (children.length === 0) return;
    setViewMode(parent.view);
    setDrillPath([...buildPathForParent(parent.parentId), nodeId]);
    setSelectedNodeId(children[0].id);
  };

  const handleSelectAnyNode = (nodeId: string) => {
    const target = findArchNodeById(nodeId);
    if (!target) return;
    setViewMode(target.view);
    setDrillPath(buildPathForParent(target.parentId));
    setSelectedNodeId(target.id);
  };

  // Handle cross-module deep link from Network Explorer -> Windows Explorer
  useEffect(() => {
    if (!initialFocusNodeId) return;
    const target = findArchNodeById(initialFocusNodeId);
    if (target) {
      setViewMode(target.view);
      setDrillPath(buildPathForParent(target.parentId));
      setSelectedNodeId(target.id);
    }
    onConsumeFocusNode?.();
  }, [initialFocusNodeId, onConsumeFocusNode]);

  const handleAnalyzeFirewallLiveCheck = (snap: FirewallLiveCheckSnapshot) => {
    setLiveFirewallSnapshot(snap);
    const prompt =
      language === 'ru'
        ? `Разбери реальные результаты read-only Live Check Windows Firewall с моего компьютера:\n\n${snap.rawSummaryText}\n\nОбъясни: всё ли в порядке со службами MpsSvc и BFE, какой профиль сейчас активен на интерфейсе, есть ли риски и какие 1–2 диагностические команды стоит знать дальше.`
        : `Interpret this real read-only Windows Firewall Live Check from my PC:\n\n${snap.rawSummaryText}\n\nExplain whether MpsSvc and BFE look healthy, which network profile is active on my interface, any risks, and 1-2 useful follow-up diagnostic commands.`;
    onAskMentor(prompt);
  };

  const handleAnalyzeSubsystemLiveCheck = (snap: SubsystemLiveCheckSnapshot) => {
    setLiveSubsystemSnapshot(snap);
    const labelMap: Record<SubsystemLiveCheckKind, string> = {
      boot: language === 'ru' ? 'Boot & Recovery (Загрузка и восстановление)' : 'Boot & Recovery',
      services: language === 'ru' ? 'System Services & svchost (Службы Windows)' : 'System Services & svchost',
      networking: language === 'ru' ? 'Windows Networking Stack (Сетевой стек)' : 'Windows Networking Stack',
      memory: language === 'ru' ? 'Memory Management (RAM, Commit, Pagefile)' : 'Memory Management',
      storage: language === 'ru' ? 'Storage & NTFS (Диски, тома, драйверы)' : 'Storage & NTFS',
      registry: language === 'ru' ? 'Registry Hives (Кусты реестра и политики)' : 'Registry Hives',
      security: language === 'ru' ? 'Security: LSASS, Access Token и UAC/ACL' : 'Security: LSASS, Tokens & ACL/UAC',
      eventlog: language === 'ru' ? 'Event Logging & ETW (Журналы событий)' : 'Event Logging & ETW',
      updates: language === 'ru' ? 'Windows Update & WinSxS (Обновления и CBS)' : 'Windows Update & WinSxS'
    };
    const prompt =
      language === 'ru'
        ? `Разбери реальные результаты read-only Live Check подсистемы «${labelMap[snap.kind]}» с моего компьютера:\n\n${snap.rawSummaryText}\n\nОбъясни, что в этом срезе нормально, на что стоит обратить внимание и какие 1–2 безопасные команды полезно выполнить для углубления.`
        : `Interpret this real read-only Live Check for "${labelMap[snap.kind]}" from my PC:\n\n${snap.rawSummaryText}\n\nExplain what looks healthy, anything worth noticing, and 1-2 safe read-only commands to explore further.`;
    onAskMentor(prompt);
  };

  const layerAccentBorder = (accent: 'primary' | 'secondary' | 'info' | 'warning' | 'success') => {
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
        case 'success':
          return 'rgba(74, 222, 128, 0.45)';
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
      case 'success':
        return 'rgba(21, 128, 61, 0.50)';
    }
  };

  const renderNodeCard = (node: WindowsArchNode, compact = false) => {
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
              {node.hasDrilldown && (
                <Chip
                  size="small"
                  icon={<ZoomInOutlinedIcon sx={{ fontSize: '13px !important' }} />}
                  label={`L${currentLevel + 1}`}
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
              setDrillPath([]);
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
          {drillAncestors.map((ancestor, idx) => {
            const isLast = idx === drillAncestors.length - 1;
            if (isLast) {
              return (
                <Typography
                  key={ancestor.id}
                  variant="body2"
                  sx={{ fontWeight: 700, fontSize: '0.8rem', color: 'secondary.main' }}
                >
                  {loc(ancestor.title)}
                </Typography>
              );
            }
            return (
              <Link
                key={ancestor.id}
                component="button"
                type="button"
                underline="hover"
                color="text.secondary"
                onClick={() => {
                  const nextPath = drillPath.slice(0, idx + 1);
                  setDrillPath(nextPath);
                  const firstChild = getNodesForView('architecture', ancestor.id)[0];
                  if (firstChild) setSelectedNodeId(firstChild.id);
                }}
                sx={{ fontWeight: 500, fontSize: '0.8rem' }}
              >
                {loc(ancestor.title)}
              </Link>
            );
          })}
        </Breadcrumbs>

        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            size="small"
            variant="outlined"
            color={currentLevel >= 3 ? 'success' : currentLevel === 2 ? 'secondary' : 'primary'}
            label={
              currentLevel >= 3
                ? 'Level 3 · Functional Flow'
                : currentLevel === 2
                  ? 'Level 2 · Subsystem'
                  : 'Level 1 · Map'
            }
            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
          />
          {activeParentNode && (
            <Button
              size="small"
              startIcon={<ArrowBackIcon sx={{ fontSize: 15 }} />}
              onClick={() => {
                const popped = drillPath[drillPath.length - 1];
                setDrillPath((prev) => prev.slice(0, -1));
                setSelectedNodeId(popped);
              }}
              sx={{ textTransform: 'none', py: 0.15, fontSize: '0.76rem' }}
            >
              {t('winExplorer.backUp')}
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
            pr: { lg: 0.5 },
            pb: 8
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

          {viewMode === 'architecture' &&
            activeParentNode &&
            activeParentNode.id !== 'sec-firewall' &&
            !activeFlowConfig && (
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

          {activeParentNode && activeFlowConfig && (
            <Stack spacing={1.25}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t(activeFlowConfig.flowTitleKey as Parameters<typeof t>[0])}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t(activeFlowConfig.flowNoteKey as Parameters<typeof t>[0])}
                </Typography>
              </Alert>

              {visibleNodes.map((node, idx) => (
                <Box key={node.id}>
                  {renderNodeCard(node, true)}
                  {idx < visibleNodes.length - 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.2 }}>
                      <ArrowDownwardIcon sx={{ fontSize: 16, color: activeFlowConfig.arrowColor }} />
                    </Box>
                  )}
                </Box>
              ))}

              <SubsystemLiveCheckCard
                kind={activeFlowConfig.kind}
                title={t(activeFlowConfig.liveTitleKey as Parameters<typeof t>[0])}
                subtitle={t(activeFlowConfig.liveSubtitleKey as Parameters<typeof t>[0])}
                resolvedTheme={resolvedTheme}
                onLiveSnapshotChange={setLiveSubsystemSnapshot}
                onAnalyzeWithMentor={handleAnalyzeSubsystemLiveCheck}
              />
            </Stack>
          )}

          {viewMode === 'architecture' && activeParentNode?.id === 'sec-firewall' && (
            <Stack spacing={1.25}>
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('winExplorer.firewallFlow.title')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('winExplorer.firewallFlow.note')}
                </Typography>
              </Alert>

              {/* 6-step vertical functional dependency chain (Section 9) */}
              {visibleNodes.map((node, idx) => (
                <Box key={node.id}>
                  {renderNodeCard(node, true)}
                  {idx < visibleNodes.length - 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.2 }}>
                      <ArrowDownwardIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                    </Box>
                  )}
                </Box>
              ))}

              {/* Level 4 + 5: On-Demand Read-Only Live Check & AI Mentor Analysis */}
              <FirewallLiveCheckCard
                resolvedTheme={resolvedTheme}
                onLiveSnapshotChange={setLiveFirewallSnapshot}
                onAnalyzeWithMentor={handleAnalyzeFirewallLiveCheck}
              />
            </Stack>
          )}

          {viewMode === 'physical' && !activeParentNode && (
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

          {viewMode === 'filesystem' && !activeParentNode && (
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
            onJumpToNetworkNode={onJumpToNetworkNode}
            onOpenLiveLab={onOpenLiveLab}
            onOpenInConsole={onOpenInConsole}
            onAskMentor={onAskMentor}
          />
        </Grid>
      </Grid>
    </Stack>
  );
}
