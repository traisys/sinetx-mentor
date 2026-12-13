import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import SyncOutlinedIcon from '@mui/icons-material/SyncOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import CenterFocusStrongOutlinedIcon from '@mui/icons-material/CenterFocusStrongOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useI18n } from '../../renderer/i18n';
import { VALID_DEVICE_CATEGORIES } from '../../shared/scannerParsers';
import type { DeviceCategory } from '../../shared/scannerTypes';
import { THEME_COLORS } from '../../shared/themeColors';
import { VALID_TOPOLOGY_LINK_TYPES } from '../../shared/topologyLayout';
import type {
  TopologyGraphSnapshot,
  TopologyLayoutPreset,
  TopologyLinkType,
  TopologyNodeRecord,
  TopologyNodeStatus
} from '../../shared/topologyTypes';
import type { ResolvedTheme } from '../../shared/types';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';
const NODE_W = 172;
const NODE_H = 74;

const TYPE_TAG: Record<DeviceCategory, string> = {
  router: 'RTR',
  switch: 'SW',
  server: 'SRV',
  workstation: 'PC',
  printer: 'PRN',
  mobile: 'MOB',
  iot: 'IOT',
  unknown: 'DEV'
};

function linkColor(linkType: TopologyLinkType, primary: string, magenta: string): string {
  switch (linkType) {
    case 'uplink':
      return magenta;
    case 'fiber':
      return '#F59E0B';
    case 'wifi':
      return '#22C55E';
    case 'vpn':
      return '#A855F7';
    default:
      return primary;
  }
}

export interface NetworkTopologyViewProps {
  resolvedTheme: ResolvedTheme;
}

export function NetworkTopologyView({ resolvedTheme }: NetworkTopologyViewProps) {
  const { t } = useI18n();
  const tokens = THEME_COLORS[resolvedTheme];
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [graph, setGraph] = useState<TopologyGraphSnapshot>({
    nodes: [],
    edges: [],
    updatedAt: ''
  });
  const [busy, setBusy] = useState(false);
  const [layoutPreset, setLayoutPreset] = useState<TopologyLayoutPreset>('subnet');
  const [banner, setBanner] = useState<{ severity: 'success' | 'info' | 'error'; text: string } | null>(
    null
  );

  // Selection
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 30, y: 20 });

  // Drag refs
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<
    | { kind: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | null
  >(null);

  // Node Dialog state
  const [nodeDialogOpen, setNodeDialogOpen] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [nodeForm, setNodeForm] = useState({
    label: '',
    ip: '',
    mac: '',
    deviceType: 'workstation' as DeviceCategory,
    subnetGroup: '',
    vlan: '',
    status: 'online' as TopologyNodeStatus,
    notes: ''
  });

  // Edge Dialog state
  const [edgeDialogOpen, setEdgeDialogOpen] = useState(false);
  const [edgeForm, setEdgeForm] = useState({
    sourceId: '',
    targetId: '',
    linkType: 'ethernet' as TopologyLinkType,
    label: ''
  });

  const fitViewForNodes = useCallback((nodes: TopologyNodeRecord[]) => {
    if (nodes.length === 0) {
      setZoom(1);
      setPan({ x: 30, y: 20 });
      return;
    }
    const minX = Math.min(...nodes.map((n) => n.x)) - NODE_W / 2 - 40;
    const minY = Math.min(...nodes.map((n) => n.y)) - NODE_H / 2 - 40;
    const maxX = Math.max(...nodes.map((n) => n.x)) + NODE_W / 2 + 40;
    const maxY = Math.max(...nodes.map((n) => n.y)) + NODE_H / 2 + 40;
    const rect = svgRef.current?.getBoundingClientRect();
    const viewW = rect && rect.width > 200 ? rect.width : 820;
    const viewH = rect && rect.height > 200 ? rect.height : 540;
    const spanW = Math.max(200, maxX - minX);
    const spanH = Math.max(200, maxY - minY);
    const nextZoom = Math.max(0.45, Math.min(1.15, Math.min(viewW / spanW, viewH / spanH) * 0.92));
    setZoom(nextZoom);
    setPan({
      x: Math.round((viewW - spanW * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((viewH - spanH * nextZoom) / 2 - minY * nextZoom)
    });
  }, []);

  const loadGraph = useCallback(async () => {
    if (!api) return;
    try {
      const g = await api.getTopologyGraph();
      setGraph(g);
      if (g.nodes.length > 0) {
        fitViewForNodes(g.nodes);
      }
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  }, [api, fitViewForNodes, t]);

  useEffect(() => {
    void loadGraph();
  }, [loadGraph]);

  const handleAutoImport = useCallback(async () => {
    if (!api) return;
    setBusy(true);
    try {
      const g = await api.importTopologyFromScanner();
      setGraph(g);
      setLayoutPreset('subnet');
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      fitViewForNodes(g.nodes);
      setBanner({
        severity: 'success',
        text: t('topo.banner.imported', { nodes: g.nodes.length, edges: g.edges.length })
      });
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    } finally {
      setBusy(false);
    }
  }, [api, fitViewForNodes, t]);

  const handleApplyLayout = useCallback(
    async (preset: TopologyLayoutPreset) => {
      setLayoutPreset(preset);
      if (!api || graph.nodes.length === 0) return;
      setBusy(true);
      try {
        const g = await api.applyTopologyLayout(preset);
        setGraph(g);
        fitViewForNodes(g.nodes);
      } catch (err) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
        });
      } finally {
        setBusy(false);
      }
    },
    [api, fitViewForNodes, graph.nodes.length, t]
  );

  const handleExport = useCallback(
    async (format: 'svg' | 'json') => {
      if (!api) return;
      setBusy(true);
      try {
        const res = await api.exportTopology(format);
        setBanner({ severity: res.ok ? 'success' : 'info', text: res.message });
      } catch (err) {
        setBanner({
          severity: 'error',
          text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
        });
      } finally {
        setBusy(false);
      }
    },
    [api, t]
  );

  const openAddNodeDialog = () => {
    setEditingNodeId(null);
    setNodeForm({
      label: '',
      ip: '',
      mac: '',
      deviceType: 'workstation',
      subnetGroup: '',
      vlan: '',
      status: 'online',
      notes: ''
    });
    setNodeDialogOpen(true);
  };

  const openEditNodeDialog = (node: TopologyNodeRecord) => {
    setEditingNodeId(node.id);
    setNodeForm({
      label: node.label,
      ip: node.ip,
      mac: node.mac,
      deviceType: node.deviceType,
      subnetGroup: node.subnetGroup,
      vlan: node.vlan,
      status: node.status,
      notes: node.notes
    });
    setNodeDialogOpen(true);
  };

  const handleSaveNode = async () => {
    if (!api || !nodeForm.label.trim()) return;
    const existing = editingNodeId ? graph.nodes.find((n) => n.id === editingNodeId) : undefined;
    try {
      const saved = await api.upsertTopologyNode({
        id: editingNodeId ?? undefined,
        label: nodeForm.label.trim(),
        ip: nodeForm.ip.trim(),
        mac: nodeForm.mac.trim(),
        deviceType: nodeForm.deviceType,
        subnetGroup: nodeForm.subnetGroup.trim() || undefined,
        vlan: nodeForm.vlan.trim(),
        status: nodeForm.status,
        isLocal: existing?.isLocal ?? false,
        notes: nodeForm.notes.trim(),
        x: existing ? existing.x : 180 + (graph.nodes.length % 4) * 210,
        y: existing ? existing.y : 140 + Math.floor(graph.nodes.length / 4) * 130
      });
      const refreshed = await api.getTopologyGraph();
      setGraph(refreshed);
      setSelectedNodeId(saved.id);
      setSelectedEdgeId(null);
      setNodeDialogOpen(false);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (!api) return;
    try {
      await api.deleteTopologyNode(id);
      const refreshed = await api.getTopologyGraph();
      setGraph(refreshed);
      setSelectedNodeId(null);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const openAddEdgeDialog = () => {
    const first = selectedNodeId ?? graph.nodes[0]?.id ?? '';
    const second = graph.nodes.find((n) => n.id !== first)?.id ?? '';
    setEdgeForm({
      sourceId: first,
      targetId: second,
      linkType: 'ethernet',
      label: ''
    });
    setEdgeDialogOpen(true);
  };

  const handleSaveEdge = async () => {
    if (!api || !edgeForm.sourceId || !edgeForm.targetId || edgeForm.sourceId === edgeForm.targetId) {
      return;
    }
    try {
      const saved = await api.upsertTopologyEdge({
        sourceId: edgeForm.sourceId,
        targetId: edgeForm.targetId,
        linkType: edgeForm.linkType,
        label: edgeForm.label.trim()
      });
      const refreshed = await api.getTopologyGraph();
      setGraph(refreshed);
      setSelectedEdgeId(saved.id);
      setSelectedNodeId(null);
      setEdgeDialogOpen(false);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  const handleDeleteEdge = async (id: string) => {
    if (!api) return;
    try {
      await api.deleteTopologyEdge(id);
      const refreshed = await api.getTopologyGraph();
      setGraph(refreshed);
      setSelectedEdgeId(null);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: t('error.actionFailed', { reason: err instanceof Error ? err.message : String(err) })
      });
    }
  };

  // Pointer handlers for drag & pan
  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).getAttribute('data-canvas-bg') === '1') {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: TopologyNodeRecord) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y
    };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === 'pan') {
      setPan({
        x: Math.round(drag.origPanX + (e.clientX - drag.startX)),
        y: Math.round(drag.origPanY + (e.clientY - drag.startY))
      });
    } else if (drag.kind === 'node') {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      const nextX = Math.round(drag.origX + dx);
      const nextY = Math.round(drag.origY + dy);
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x: nextX, y: nextY } : n))
      }));
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    if (drag && drag.kind === 'node' && api) {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        void api.moveTopologyNode(drag.nodeId, Math.round(drag.origX + dx), Math.round(drag.origY + dy));
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.max(0.4, Math.min(2.2, Number((z * factor).toFixed(2)))));
  };

  const nodeMap = useMemo(() => {
    const map = new Map<string, TopologyNodeRecord>();
    for (const n of graph.nodes) map.set(n.id, n);
    return map;
  }, [graph.nodes]);

  // Visual bounding hulls per subnet group
  const subnetHulls = useMemo(() => {
    const groups = new Map<string, TopologyNodeRecord[]>();
    for (const n of graph.nodes) {
      const key = n.subnetGroup || 'Core / Manual';
      const arr = groups.get(key) ?? [];
      arr.push(n);
      groups.set(key, arr);
    }
    return Array.from(groups.entries()).map(([subnet, members]) => {
      const minX = Math.min(...members.map((m) => m.x)) - NODE_W / 2 - 22;
      const minY = Math.min(...members.map((m) => m.y)) - NODE_H / 2 - 34;
      const maxX = Math.max(...members.map((m) => m.x)) + NODE_W / 2 + 22;
      const maxY = Math.max(...members.map((m) => m.y)) + NODE_H / 2 + 22;
      return { subnet, x: minX, y: minY, width: maxX - minX, height: maxY - minY, count: members.length };
    });
  }, [graph.nodes]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const selectedEdge = selectedEdgeId ? graph.edges.find((e) => e.id === selectedEdgeId) ?? null : null;

  const isDark = resolvedTheme === 'dark';

  return (
    <Stack spacing={2}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1}
      >
        <Box>
          <Typography variant="h6">{t('topo.title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('topo.subtitle')}
          </Typography>
        </Box>
        <Chip
          size="small"
          variant="outlined"
          sx={{ fontFamily: MONO_FONT }}
          label={t('topo.stats', {
            nodes: graph.nodes.length,
            edges: graph.edges.length,
            subnets: subnetHulls.length
          })}
        />
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Toolbar */}
      <Card>
        <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'stretch', lg: 'center' }}
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Button
                size="small"
                variant="contained"
                startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <SyncOutlinedIcon />}
                disabled={busy}
                onClick={() => void handleAutoImport()}
              >
                {t('topo.importScanner')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddCircleOutlineIcon />}
                onClick={openAddNodeDialog}
              >
                {t('topo.addNode')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<LinkOutlinedIcon />}
                disabled={graph.nodes.length < 2}
                onClick={openAddEdgeDialog}
              >
                {t('topo.addLink')}
              </Button>

              <FormControl size="small" sx={{ minWidth: 135 }}>
                <InputLabel id="topo-layout-label">{t('topo.layout.label')}</InputLabel>
                <Select
                  labelId="topo-layout-label"
                  value={layoutPreset}
                  label={t('topo.layout.label')}
                  onChange={(e) => void handleApplyLayout(e.target.value as TopologyLayoutPreset)}
                >
                  <MenuItem value="subnet">{t('topo.layout.subnet')}</MenuItem>
                  <MenuItem value="radial">{t('topo.layout.radial')}</MenuItem>
                  <MenuItem value="grid">{t('topo.layout.grid')}</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Tooltip title={t('topo.zoomOut')}>
                <IconButton
                  size="small"
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                >
                  <ZoomOutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Typography variant="caption" sx={{ fontFamily: MONO_FONT, minWidth: 42, textAlign: 'center' }}>
                {Math.round(zoom * 100)}%
              </Typography>
              <Tooltip title={t('topo.zoomIn')}>
                <IconButton
                  size="small"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                >
                  <ZoomInIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('topo.fitView')}>
                <IconButton size="small" onClick={() => fitViewForNodes(graph.nodes)}>
                  <CenterFocusStrongOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
              <Button
                size="small"
                variant="outlined"
                color="secondary"
                startIcon={<DownloadOutlinedIcon fontSize="small" />}
                disabled={graph.nodes.length === 0 || busy}
                onClick={() => void handleExport('svg')}
              >
                {t('topo.exportSvg')}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadOutlinedIcon fontSize="small" />}
                disabled={graph.nodes.length === 0 || busy}
                onClick={() => void handleExport('json')}
              >
                {t('topo.exportJson')}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Main Split: Interactive SVG Canvas + Right Inspector */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
          gap: 2,
          alignItems: 'stretch'
        }}
      >
        <Card sx={{ position: 'relative', overflow: 'hidden', minHeight: 540 }}>
          {graph.nodes.length === 0 ? (
            <Stack
              alignItems="center"
              justifyContent="center"
              spacing={1.5}
              sx={{ height: 540, px: 3, textAlign: 'center' }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                {t('topo.empty.title')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480 }}>
                {t('topo.empty.body')}
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<SyncOutlinedIcon />}
                  onClick={() => void handleAutoImport()}
                >
                  {t('topo.importScanner')}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddCircleOutlineIcon />}
                  onClick={openAddNodeDialog}
                >
                  {t('topo.addNode')}
                </Button>
              </Stack>
            </Stack>
          ) : (
            <svg
              ref={svgRef}
              width="100%"
              height="540"
              style={{
                display: 'block',
                cursor: 'grab',
                userSelect: 'none',
                touchAction: 'none',
                background: isDark ? '#0B1220' : '#F8FAFC'
              }}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onWheel={handleWheel}
            >
              <defs>
                <pattern
                  id="topo-dot-grid"
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <circle
                    cx="1.5"
                    cy="1.5"
                    r="1"
                    fill={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.22)'}
                  />
                </pattern>
              </defs>
              <rect
                data-canvas-bg="1"
                width="100%"
                height="100%"
                fill="url(#topo-dot-grid)"
              />

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Subnet Group Hulls */}
                {subnetHulls.map((hull) => (
                  <g key={hull.subnet}>
                    <rect
                      x={hull.x}
                      y={hull.y}
                      width={hull.width}
                      height={hull.height}
                      rx={14}
                      fill={isDark ? 'rgba(59,130,246,0.06)' : 'rgba(37,99,235,0.05)'}
                      stroke={isDark ? 'rgba(148,163,184,0.25)' : 'rgba(100,116,139,0.28)'}
                      strokeDasharray="6 4"
                      strokeWidth={1.2}
                    />
                    <text
                      x={hull.x + 12}
                      y={hull.y + 18}
                      fill={isDark ? '#94A3B8' : '#475569'}
                      fontFamily={MONO_FONT}
                      fontSize={11}
                      fontWeight={600}
                    >
                      {hull.subnet} ({hull.count})
                    </text>
                  </g>
                ))}

                {/* Edges */}
                {graph.edges.map((edge) => {
                  const src = nodeMap.get(edge.sourceId);
                  const dst = nodeMap.get(edge.targetId);
                  if (!src || !dst) return null;
                  const isSelected = selectedEdgeId === edge.id;
                  const stroke = linkColor(edge.linkType, tokens.primary, tokens.accentMagenta);
                  const mx = (src.x + dst.x) / 2;
                  const my = (src.y + dst.y) / 2;
                  return (
                    <g
                      key={edge.id}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                      }}
                    >
                      <line
                        x1={src.x}
                        y1={src.y}
                        x2={dst.x}
                        y2={dst.y}
                        stroke="transparent"
                        strokeWidth={12}
                      />
                      <line
                        x1={src.x}
                        y1={src.y}
                        x2={dst.x}
                        y2={dst.y}
                        stroke={stroke}
                        strokeWidth={isSelected ? 3.5 : 2}
                        strokeDasharray={edge.linkType === 'wifi' || edge.linkType === 'vpn' ? '6 4' : undefined}
                      />
                      {edge.label && (
                        <text
                          x={mx}
                          y={my - 6}
                          textAnchor="middle"
                          fill={isDark ? '#CBD5E1' : '#334155'}
                          fontFamily={MONO_FONT}
                          fontSize={10}
                          fontWeight={600}
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {graph.nodes.map((node) => {
                  const isSelected = selectedNodeId === node.id;
                  const rx = node.x - NODE_W / 2;
                  const ry = node.y - NODE_H / 2;
                  const accent =
                    node.deviceType === 'router'
                      ? tokens.accentMagenta
                      : node.isLocal
                        ? tokens.primary
                        : node.status === 'online'
                          ? '#22C55E'
                          : '#64748B';
                  const statusDot =
                    node.status === 'online'
                      ? '#22C55E'
                      : node.status === 'offline'
                        ? '#EF4444'
                        : '#94A3B8';

                  return (
                    <g
                      key={node.id}
                      style={{ cursor: 'move' }}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                    >
                      {isSelected && (
                        <rect
                          x={rx - 4}
                          y={ry - 4}
                          width={NODE_W + 8}
                          height={NODE_H + 8}
                          rx={13}
                          fill="none"
                          stroke={tokens.accentMagenta}
                          strokeWidth={2}
                          strokeDasharray="4 3"
                        />
                      )}
                      <rect
                        x={rx}
                        y={ry}
                        width={NODE_W}
                        height={NODE_H}
                        rx={10}
                        fill={isDark ? '#162033' : '#FFFFFF'}
                        stroke={accent}
                        strokeWidth={isSelected ? 2.4 : 1.6}
                      />
                      <circle cx={rx + 14} cy={ry + 17} r={4.5} fill={statusDot} />
                      <text
                        x={rx + 25}
                        y={ry + 21}
                        fill={isDark ? '#F1F5F9' : '#0F172A'}
                        fontFamily="Segoe UI, sans-serif"
                        fontSize={12}
                        fontWeight={700}
                      >
                        {node.label.length > 16 ? `${node.label.slice(0, 15)}…` : node.label}
                      </text>
                      <rect
                        x={rx + NODE_W - 40}
                        y={ry + 8}
                        width={32}
                        height={17}
                        rx={4}
                        fill={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.07)'}
                      />
                      <text
                        x={rx + NODE_W - 24}
                        y={ry + 20}
                        textAnchor="middle"
                        fill={accent}
                        fontFamily={MONO_FONT}
                        fontSize={9.5}
                        fontWeight={700}
                      >
                        {TYPE_TAG[node.deviceType]}
                      </text>
                      <text
                        x={rx + 12}
                        y={ry + 43}
                        fill={isDark ? '#CBD5E1' : '#334155'}
                        fontFamily={MONO_FONT}
                        fontSize={11}
                      >
                        {node.ip || '—'}
                      </text>
                      <text
                        x={rx + 12}
                        y={ry + 60}
                        fill={isDark ? '#94A3B8' : '#64748B'}
                        fontFamily={MONO_FONT}
                        fontSize={9.5}
                      >
                        {(node.vlan ? `VLAN ${node.vlan}` : node.vendor || node.subnetGroup).slice(0, 24)}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          )}
        </Card>

        {/* Right Inspector Panel */}
        <Card>
          <CardContent>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t('topo.inspector.title')}
            </Typography>
            <Divider sx={{ mb: 1.5 }} />

            {selectedNode ? (
              <Stack spacing={1.25}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                    {selectedNode.label}
                  </Typography>
                  <Chip
                    size="small"
                    color={selectedNode.status === 'online' ? 'success' : 'default'}
                    variant="outlined"
                    label={selectedNode.status}
                    sx={{ height: 20 }}
                  />
                </Stack>

                {[
                  [t('topo.inspector.ip'), selectedNode.ip || '—'],
                  [t('topo.inspector.mac'), selectedNode.mac || '—'],
                  [t('topo.inspector.vendor'), selectedNode.vendor || '—'],
                  [t('topo.inspector.type'), t(`scan.type.${selectedNode.deviceType}`)],
                  [t('topo.inspector.subnet'), selectedNode.subnetGroup || '—'],
                  [t('topo.inspector.vlan'), selectedNode.vlan || '—'],
                  [t('topo.inspector.notes'), selectedNode.notes || '—']
                ].map(([k, v]) => (
                  <Box key={k}>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {k}
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: MONO_FONT, wordBreak: 'break-word' }}>
                      {v}
                    </Typography>
                  </Box>
                ))}

                <Divider />
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<EditOutlinedIcon fontSize="small" />}
                    onClick={() => openEditNodeDialog(selectedNode)}
                    fullWidth
                  >
                    {t('topo.inspector.edit')}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteOutlineIcon fontSize="small" />}
                    onClick={() => void handleDeleteNode(selectedNode.id)}
                    fullWidth
                  >
                    {t('topo.inspector.delete')}
                  </Button>
                </Stack>
              </Stack>
            ) : selectedEdge ? (
              <Stack spacing={1.25}>
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t('topo.inspector.linkEndpoints')}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {nodeMap.get(selectedEdge.sourceId)?.label ?? selectedEdge.sourceId} ↔{' '}
                    {nodeMap.get(selectedEdge.targetId)?.label ?? selectedEdge.targetId}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t('topo.inspector.linkType')}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={t(`topo.link.${selectedEdge.linkType}`)}
                    sx={{ mt: 0.5 }}
                  />
                </Box>
                {selectedEdge.label && (
                  <Box>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {t('topo.dialog.linkLabel')}
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: MONO_FONT }}>
                      {selectedEdge.label}
                    </Typography>
                  </Box>
                )}
                <Divider />
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteOutlineIcon fontSize="small" />}
                  onClick={() => void handleDeleteEdge(selectedEdge.id)}
                >
                  {t('topo.inspector.delete')}
                </Button>
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {t('topo.inspector.hint')}
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Add/Edit Node Dialog */}
      <Dialog open={nodeDialogOpen} onClose={() => setNodeDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          {editingNodeId ? t('topo.dialog.editNodeTitle') : t('topo.dialog.addNodeTitle')}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField
              size="small"
              required
              label={t('topo.dialog.label')}
              value={nodeForm.label}
              onChange={(e) => setNodeForm((f) => ({ ...f, label: e.target.value }))}
            />
            <TextField
              size="small"
              label={t('topo.inspector.ip')}
              value={nodeForm.ip}
              onChange={(e) => setNodeForm((f) => ({ ...f, ip: e.target.value }))}
              placeholder="192.168.0.10"
            />
            <TextField
              size="small"
              label={t('topo.inspector.mac')}
              value={nodeForm.mac}
              onChange={(e) => setNodeForm((f) => ({ ...f, mac: e.target.value }))}
              placeholder="aa:bb:cc:dd:ee:ff"
            />
            <FormControl size="small">
              <InputLabel>{t('topo.inspector.type')}</InputLabel>
              <Select
                label={t('topo.inspector.type')}
                value={nodeForm.deviceType}
                onChange={(e) =>
                  setNodeForm((f) => ({ ...f, deviceType: e.target.value as DeviceCategory }))
                }
              >
                {VALID_DEVICE_CATEGORIES.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {t(`scan.type.${cat}`)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                label={t('topo.dialog.subnet')}
                value={nodeForm.subnetGroup}
                onChange={(e) => setNodeForm((f) => ({ ...f, subnetGroup: e.target.value }))}
                placeholder="192.168.0.0/24"
                fullWidth
              />
              <TextField
                size="small"
                label={t('topo.dialog.vlan')}
                value={nodeForm.vlan}
                onChange={(e) => setNodeForm((f) => ({ ...f, vlan: e.target.value }))}
                placeholder="10"
                sx={{ width: 120 }}
              />
            </Stack>
            <TextField
              size="small"
              multiline
              minRows={2}
              label={t('topo.inspector.notes')}
              value={nodeForm.notes}
              onChange={(e) => setNodeForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNodeDialogOpen(false)}>{t('scan.registry.cancel')}</Button>
          <Button variant="contained" disabled={!nodeForm.label.trim()} onClick={() => void handleSaveNode()}>
            {t('scan.registry.save')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Link Dialog */}
      <Dialog open={edgeDialogOpen} onClose={() => setEdgeDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t('topo.dialog.addLinkTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <FormControl size="small">
              <InputLabel>{t('topo.dialog.source')}</InputLabel>
              <Select
                label={t('topo.dialog.source')}
                value={edgeForm.sourceId}
                onChange={(e) => setEdgeForm((f) => ({ ...f, sourceId: e.target.value }))}
              >
                {graph.nodes.map((n) => (
                  <MenuItem key={n.id} value={n.id}>
                    {n.label} {n.ip ? `(${n.ip})` : ''}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small">
              <InputLabel>{t('topo.dialog.target')}</InputLabel>
              <Select
                label={t('topo.dialog.target')}
                value={edgeForm.targetId}
                onChange={(e) => setEdgeForm((f) => ({ ...f, targetId: e.target.value }))}
              >
                {graph.nodes.map((n) => (
                  <MenuItem key={n.id} value={n.id}>
                    {n.label} {n.ip ? `(${n.ip})` : ''}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small">
              <InputLabel>{t('topo.dialog.linkType')}</InputLabel>
              <Select
                label={t('topo.dialog.linkType')}
                value={edgeForm.linkType}
                onChange={(e) =>
                  setEdgeForm((f) => ({ ...f, linkType: e.target.value as TopologyLinkType }))
                }
              >
                {VALID_TOPOLOGY_LINK_TYPES.map((lt) => (
                  <MenuItem key={lt} value={lt}>
                    {t(`topo.link.${lt}`)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label={t('topo.dialog.linkLabel')}
              value={edgeForm.label}
              onChange={(e) => setEdgeForm((f) => ({ ...f, label: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEdgeDialogOpen(false)}>{t('scan.registry.cancel')}</Button>
          <Button
            variant="contained"
            disabled={!edgeForm.sourceId || !edgeForm.targetId || edgeForm.sourceId === edgeForm.targetId}
            onClick={() => void handleSaveEdge()}
          >
            {t('scan.registry.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
