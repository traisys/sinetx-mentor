import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import { useI18n } from '../../renderer/i18n';
import type { PacketDetailNode, PacketDissectionResult } from '../../shared/captureTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import type { ResolvedTheme } from '../../shared/types';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export interface PacketDetailsTreeProps {
  selectedPacketNo: number | null;
  dissection: PacketDissectionResult | null;
  loading: boolean;
  selectedNodeId: string | null;
  onSelectNode: (node: PacketDetailNode) => void;
  resolvedTheme: ResolvedTheme;
}

function collectExpandableIds(nodes: PacketDetailNode[], out: Set<string>): void {
  for (const node of nodes) {
    if (node.children.length > 0) {
      out.add(node.id);
      collectExpandableIds(node.children, out);
    }
  }
}

interface TreeRowProps {
  node: PacketDetailNode;
  depth: number;
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (node: PacketDetailNode) => void;
  resolvedTheme: ResolvedTheme;
}

function TreeRow({
  node,
  depth,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
  resolvedTheme
}: TreeRowProps) {
  const tokens = THEME_COLORS[resolvedTheme];
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedNodeId === node.id;
  const isLayer = depth === 0;

  return (
    <>
      <Box
        role="treeitem"
        aria-expanded={hasChildren ? isExpanded : undefined}
        aria-selected={isSelected}
        onClick={() => onSelect(node)}
        onDoubleClick={() => {
          if (hasChildren) onToggle(node.id);
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          pl: `${depth * 16 + 6}px`,
          pr: 1,
          py: 0.35,
          cursor: 'pointer',
          borderRadius: 0.75,
          bgcolor: isSelected ? tokens.sidebarActiveBg : 'transparent',
          color: isSelected
            ? tokens.primaryText
            : isLayer
              ? 'text.primary'
              : 'text.secondary',
          '&:hover': {
            bgcolor: isSelected ? tokens.sidebarActiveBg : tokens.sidebarHover
          }
        }}
      >
        {hasChildren ? (
          <Box
            component="span"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              flexShrink: 0,
              color: 'text.secondary'
            }}
          >
            {isExpanded ? (
              <ExpandMoreIcon sx={{ fontSize: 16 }} />
            ) : (
              <ChevronRightIcon sx={{ fontSize: 16 }} />
            )}
          </Box>
        ) : (
          <Box sx={{ width: 18, height: 18, flexShrink: 0 }} />
        )}

        <Typography
          noWrap
          title={node.label}
          sx={{
            flex: 1,
            minWidth: 0,
            fontFamily: isLayer ? 'inherit' : MONO_FONT,
            fontSize: isLayer ? '0.8rem' : '0.75rem',
            fontWeight: isLayer ? 600 : 400,
            color: 'inherit'
          }}
        >
          {node.label}
        </Typography>

        {node.size > 0 && (
          <Typography
            variant="caption"
            sx={{
              fontFamily: MONO_FONT,
              fontSize: '0.68rem',
              color: isSelected ? tokens.accentMagenta : 'text.secondary',
              flexShrink: 0,
              opacity: isSelected ? 1 : 0.75
            }}
          >
            @{node.pos}:{node.size}B
          </Typography>
        )}
      </Box>

      {hasChildren &&
        isExpanded &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            expandedIds={expandedIds}
            selectedNodeId={selectedNodeId}
            onToggle={onToggle}
            onSelect={onSelect}
            resolvedTheme={resolvedTheme}
          />
        ))}
    </>
  );
}

export function PacketDetailsTree({
  selectedPacketNo,
  dissection,
  loading,
  selectedNodeId,
  onSelectNode,
  resolvedTheme
}: PacketDetailsTreeProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  // When a new frame is dissected, expand the highest protocol layer by default.
  useEffect(() => {
    if (!dissection?.ok || dissection.layers.length === 0) {
      setExpandedIds(new Set());
      return;
    }
    const lastLayer = dissection.layers[dissection.layers.length - 1];
    setExpandedIds(new Set([lastLayer.id]));
  }, [dissection]);

  const toggleNode = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    if (!dissection?.layers) return;
    const all = new Set<string>();
    collectExpandableIds(dissection.layers, all);
    setExpandedIds(all);
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid',
        borderColor: tokens.border,
        borderRadius: 1.5,
        bgcolor: tokens.surface,
        overflow: 'hidden'
      }}
    >
      {/* Pane header */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          height: 30,
          px: 1.25,
          bgcolor: resolvedTheme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(16,24,40,0.035)',
          borderBottom: '1px solid',
          borderColor: tokens.border,
          flexShrink: 0,
          userSelect: 'none'
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
            {t('packet.details.title')}
          </Typography>
          {dissection?.ok && (
            <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
              {t('packet.details.frameBadge', {
                no: dissection.frameNumber,
                bytes: dissection.byteLength
              })}
            </Typography>
          )}
        </Stack>

        {dissection?.ok && dissection.layers.length > 0 && (
          <Stack direction="row" spacing={0.25}>
            <Tooltip title={t('packet.details.expandAll')}>
              <IconButton size="small" onClick={expandAll} sx={{ p: 0.25 }}>
                <UnfoldMoreIcon sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('packet.details.collapseAll')}>
              <IconButton size="small" onClick={collapseAll} sx={{ p: 0.25 }}>
                <UnfoldLessIcon sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        )}
      </Stack>

      {/* Body */}
      <Box
        role="tree"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'auto',
          p: 0.75
        }}
      >
        {selectedPacketNo === null ? (
          <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', p: 2 }}>
            <Typography variant="caption" color="text.secondary" textAlign="center">
              {t('packet.details.selectHint')}
            </Typography>
          </Box>
        ) : loading ? (
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="center"
            sx={{ height: '100%' }}
          >
            <CircularProgress size={16} />
            <Typography variant="caption" color="text.secondary">
              {t('packet.details.loading', { no: selectedPacketNo })}
            </Typography>
          </Stack>
        ) : dissection && !dissection.ok ? (
          <Box sx={{ p: 1 }}>
            <Alert severity="warning" variant="outlined" sx={{ py: 0.25 }}>
              <Typography variant="caption">{dissection.error}</Typography>
            </Alert>
          </Box>
        ) : dissection && dissection.layers.length > 0 ? (
          dissection.layers.map((layer) => (
            <TreeRow
              key={layer.id}
              node={layer}
              depth={0}
              expandedIds={expandedIds}
              selectedNodeId={selectedNodeId}
              onToggle={toggleNode}
              onSelect={onSelectNode}
              resolvedTheme={resolvedTheme}
            />
          ))
        ) : null}
      </Box>
    </Box>
  );
}
