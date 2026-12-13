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
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import AppsOutlinedIcon from '@mui/icons-material/AppsOutlined';
import CheckIcon from '@mui/icons-material/Check';
import ClearIcon from '@mui/icons-material/Clear';
import ComputerOutlinedIcon from '@mui/icons-material/ComputerOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ExtensionOutlinedIcon from '@mui/icons-material/ExtensionOutlined';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import LanOutlinedIcon from '@mui/icons-material/LanOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import SearchIcon from '@mui/icons-material/Search';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import SettingsRemoteOutlinedIcon from '@mui/icons-material/SettingsRemoteOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import StarIcon from '@mui/icons-material/Star';
import { useI18n } from '../../renderer/i18n';
import type { ConsolePrefillPayload } from '../../shared/consoleTypes';
import {
  VALID_WINDOWS_TOOL_CATEGORIES,
  VALID_WINDOWS_TOOL_LAYERS,
  buildRegistryInspectCommand,
  filterWindowsTools
} from '../../shared/windowsToolsCatalog';
import type {
  WindowsToolCategory,
  WindowsToolItem,
  WindowsToolLayer
} from '../../shared/windowsToolsTypes';

const MONO_FONT = '"Cascadia Mono", "Consolas", "Courier New", monospace';

type TreeMode = 'task' | 'layer';

function categoryIcon(cat: WindowsToolCategory) {
  switch (cat) {
    case 'network':
      return <LanOutlinedIcon fontSize="small" />;
    case 'security':
      return <SecurityOutlinedIcon fontSize="small" />;
    case 'users-services':
      return <ManageAccountsOutlinedIcon fontSize="small" />;
    case 'system-hardware':
      return <ComputerOutlinedIcon fontSize="small" />;
    case 'monitoring':
      return <MonitorHeartOutlinedIcon fontSize="small" />;
    case 'remote-files':
      return <SettingsRemoteOutlinedIcon fontSize="small" />;
    case 'registry':
      return <AccountTreeOutlinedIcon fontSize="small" />;
    default:
      return <ExtensionOutlinedIcon fontSize="small" />;
  }
}

function layerBadgeColor(
  layer: WindowsToolLayer
): 'primary' | 'secondary' | 'info' | 'warning' | 'success' | 'default' {
  switch (layer) {
    case 'winx':
      return 'secondary';
    case 'mmc':
      return 'primary';
    case 'cpl':
      return 'warning';
    case 'settings':
      return 'info';
    case 'registry':
      return 'secondary';
    case 'custom':
      return 'success';
    default:
      return 'default';
  }
}

function layerShortLabel(layer: WindowsToolLayer): string {
  switch (layer) {
    case 'winx':
      return 'Win+X';
    case 'mmc':
      return 'MMC';
    case 'cpl':
      return 'CPL';
    case 'settings':
      return 'Settings';
    case 'system32':
      return 'System32';
    case 'registry':
      return 'Registry';
    case 'custom':
      return 'Custom';
  }
}

export interface WindowsToolsViewProps {
  onOpenInConsole?: (payload: ConsolePrefillPayload) => void;
}

export function WindowsToolsView({ onOpenInConsole }: WindowsToolsViewProps) {
  const { language, t } = useI18n();
  const api = typeof window !== 'undefined' ? window.bava : undefined;

  const [tools, setTools] = useState<WindowsToolItem[]>([]);
  const [treeMode, setTreeMode] = useState<TreeMode>('task');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'FAV' | 'WINX' | WindowsToolCategory>('ALL');
  const [selectedLayer, setSelectedLayer] = useState<'ALL' | WindowsToolLayer>('ALL');
  const [query, setQuery] = useState('');
  const [onlyWinX, setOnlyWinX] = useState(false);
  const [onlyAdmin, setOnlyAdmin] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    severity: 'success' | 'info' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Add / Edit Custom Shortcut Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    titleEn: '',
    titleRu: '',
    targetPath: '',
    args: '',
    category: 'custom' as WindowsToolCategory,
    summary: '',
    tags: '',
    recommendedAdmin: false
  });

  const loadTools = useCallback(async () => {
    if (!api) return;
    try {
      const list = await api.listWindowsTools();
      setTools(list);
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  }, [api]);

  useEffect(() => {
    void loadTools();
  }, [loadTools]);

  const getTitle = (item: WindowsToolItem) =>
    language === 'ru' ? item.titleRu || item.titleEn : item.titleEn;
  const getSummary = (item: WindowsToolItem) =>
    language === 'ru' ? item.summaryRu || item.summaryEn : item.summaryEn;

  const favoriteTools = useMemo(() => tools.filter((x) => x.isFavorite), [tools]);

  const filtered = useMemo(() => {
    if (treeMode === 'layer') {
      return filterWindowsTools(tools, {
        query,
        layer: selectedLayer,
        onlyWinX,
        onlyAdmin,
        onlyFavorites
      });
    }
    return filterWindowsTools(tools, {
      query,
      category:
        selectedCategory === 'ALL' || selectedCategory === 'FAV' || selectedCategory === 'WINX'
          ? 'ALL'
          : selectedCategory,
      onlyWinX: onlyWinX || selectedCategory === 'WINX',
      onlyFavorites: onlyFavorites || selectedCategory === 'FAV',
      onlyAdmin
    });
  }, [tools, treeMode, selectedCategory, selectedLayer, query, onlyWinX, onlyAdmin, onlyFavorites]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {
      ALL: tools.length,
      FAV: 0,
      WINX: 0
    };
    for (const cat of VALID_WINDOWS_TOOL_CATEGORIES) map[cat] = 0;
    for (const item of tools) {
      if (item.isFavorite) map.FAV += 1;
      if (item.inWinX) map.WINX += 1;
      map[item.category] = (map[item.category] ?? 0) + 1;
    }
    return map;
  }, [tools]);

  const layerCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: tools.length };
    for (const l of VALID_WINDOWS_TOOL_LAYERS) map[l] = 0;
    for (const item of tools) {
      if (item.inWinX || item.layer === 'winx') map.winx += 1;
      if (item.layer !== 'winx') {
        map[item.layer] = (map[item.layer] ?? 0) + 1;
      }
    }
    return map;
  }, [tools]);

  const handleLaunch = async (item: WindowsToolItem, asAdmin = false) => {
    if (!api) return;
    setLaunchingId(item.id);
    setBanner(null);
    try {
      const res = await api.launchWindowsTool(item.id, asAdmin);
      if (res.ok) {
        setBanner({
          severity: 'success',
          text: res.elevated
            ? t('wintools.launchedAdmin', { name: getTitle(item) })
            : t('wintools.launched', { name: getTitle(item) })
        });
        await loadTools();
      } else if (res.cancelled) {
        setBanner({ severity: 'info', text: t('wintools.uacCancelled') });
      } else {
        setBanner({ severity: 'error', text: res.message });
      }
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setLaunchingId(null);
    }
  };

  const handleToggleFavorite = async (id: string) => {
    if (!api) return;
    try {
      const res = await api.toggleWindowsToolFavorite(id);
      setTools((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isFavorite: res.isFavorite } : item))
      );
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const handleCopyCommand = async (item: WindowsToolItem) => {
    try {
      await navigator.clipboard.writeText(item.runCommand);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard denial
    }
  };

  const openAddDialog = () => {
    setEditingId(null);
    setForm({
      titleEn: '',
      titleRu: '',
      targetPath: '',
      args: '',
      category: 'custom',
      summary: '',
      tags: '',
      recommendedAdmin: false
    });
    setDialogOpen(true);
  };

  const openEditDialog = (item: WindowsToolItem) => {
    setEditingId(item.id);
    setForm({
      titleEn: item.titleEn,
      titleRu: item.titleRu,
      targetPath: item.targetPath ?? item.runCommand,
      args: item.args ?? '',
      category: item.category,
      summary: language === 'ru' ? item.summaryRu : item.summaryEn,
      tags: item.tags.join(', '),
      recommendedAdmin: item.recommendedAdmin
    });
    setDialogOpen(true);
  };

  const handleBrowse = async () => {
    if (!api) return;
    try {
      const res = await api.browseWindowsToolTarget();
      if (res.ok && res.filePath) {
        setForm((prev) => ({
          ...prev,
          targetPath: res.filePath!,
          titleEn: prev.titleEn.trim() ? prev.titleEn : res.suggestedTitle || ''
        }));
      }
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const handleSaveCustom = async () => {
    if (!api || !form.titleEn.trim() || !form.targetPath.trim()) return;
    try {
      await api.upsertCustomWindowsTool({
        id: editingId ?? undefined,
        category: form.category,
        titleEn: form.titleEn.trim(),
        titleRu: form.titleRu.trim() || form.titleEn.trim(),
        summaryEn: form.summary.trim(),
        summaryRu: form.summary.trim(),
        targetPath: form.targetPath.trim(),
        args: form.args.trim(),
        recommendedAdmin: form.recommendedAdmin,
        tags: form.tags
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      });
      setDialogOpen(false);
      await loadTools();
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  const handleDeleteCustom = async (id: string) => {
    if (!api) return;
    try {
      await api.deleteCustomWindowsTool(id);
      await loadTools();
    } catch (err) {
      setBanner({
        severity: 'error',
        text: err instanceof Error ? err.message : String(err)
      });
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        gap: 1.5
      }}
    >
      {/* Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        spacing={1}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <AdminPanelSettingsOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {t('wintools.title')}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('wintools.subtitle')}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={treeMode}
            onChange={(_e, next: TreeMode | null) => {
              if (next) setTreeMode(next);
            }}
          >
            <ToggleButton value="task">
              <AppsOutlinedIcon sx={{ fontSize: 16, mr: 0.6 }} />
              {t('wintools.mode.task')}
            </ToggleButton>
            <ToggleButton value="layer">
              <LayersOutlinedIcon sx={{ fontSize: 16, mr: 0.6 }} />
              {t('wintools.mode.layer')}
            </ToggleButton>
          </ToggleButtonGroup>

          <Button
            size="small"
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openAddDialog}
          >
            {t('wintools.addShortcut')}
          </Button>
        </Stack>
      </Stack>

      {banner && (
        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Pinned Favorites Quick Strip */}
      {favoriteTools.length > 0 && (
        <Card sx={{ flexShrink: 0 }}>
          <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mr: 0.5 }}>
                <StarIcon sx={{ fontSize: 16, color: 'warning.main' }} />
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  {t('wintools.favoritesBar')}:
                </Typography>
              </Stack>
              {favoriteTools.map((fav) => (
                <Chip
                  key={fav.id}
                  size="small"
                  clickable
                  color="primary"
                  variant="outlined"
                  label={getTitle(fav)}
                  disabled={!fav.available || launchingId === fav.id}
                  onClick={() => void handleLaunch(fav, false)}
                />
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* Main 2-Pane Split: Left Tree Navigation + Right Cards Workspace */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '270px minmax(0, 1fr)' },
          gap: 1.5
        }}
      >
        {/* Left Structured Tree */}
        <Card sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <Box sx={{ flex: 1, overflowY: 'auto', py: 0.5 }}>
            {treeMode === 'task' ? (
              <List dense disablePadding>
                <ListItemButton
                  selected={selectedCategory === 'ALL'}
                  onClick={() => setSelectedCategory('ALL')}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <AppsOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary={t('wintools.tree.all')} />
                  <Chip size="small" label={categoryCounts.ALL} sx={{ height: 20, fontSize: '0.7rem' }} />
                </ListItemButton>

                <ListItemButton
                  selected={selectedCategory === 'FAV'}
                  onClick={() => setSelectedCategory('FAV')}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <StarIcon fontSize="small" color="warning" />
                  </ListItemIcon>
                  <ListItemText primary={t('wintools.tree.favorites')} />
                  <Chip size="small" label={categoryCounts.FAV} sx={{ height: 20, fontSize: '0.7rem' }} />
                </ListItemButton>

                <ListItemButton
                  selected={selectedCategory === 'WINX'}
                  onClick={() => setSelectedCategory('WINX')}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <LayersOutlinedIcon fontSize="small" color="secondary" />
                  </ListItemIcon>
                  <ListItemText primary={t('wintools.tree.winx')} />
                  <Chip size="small" label={categoryCounts.WINX} sx={{ height: 20, fontSize: '0.7rem' }} />
                </ListItemButton>

                <Divider sx={{ my: 0.75 }} />

                {VALID_WINDOWS_TOOL_CATEGORIES.map((cat) => (
                  <ListItemButton
                    key={cat}
                    selected={selectedCategory === cat}
                    onClick={() => setSelectedCategory(cat)}
                    sx={{
                      borderLeft: '3px solid',
                      borderLeftColor: selectedCategory === cat ? 'secondary.main' : 'transparent'
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 32 }}>{categoryIcon(cat)}</ListItemIcon>
                    <ListItemText
                      primary={t(`wintools.cat.${cat}`)}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: selectedCategory === cat ? 700 : 500 }}
                    />
                    <Chip
                      size="small"
                      label={categoryCounts[cat] ?? 0}
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                  </ListItemButton>
                ))}
              </List>
            ) : (
              <List dense disablePadding>
                <ListItemButton
                  selected={selectedLayer === 'ALL'}
                  onClick={() => setSelectedLayer('ALL')}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <LayersOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary={t('wintools.tree.all')} />
                  <Chip size="small" label={layerCounts.ALL} sx={{ height: 20, fontSize: '0.7rem' }} />
                </ListItemButton>

                <Divider sx={{ my: 0.75 }} />

                {VALID_WINDOWS_TOOL_LAYERS.map((layer) => (
                  <ListItemButton
                    key={layer}
                    selected={selectedLayer === layer}
                    onClick={() => setSelectedLayer(layer)}
                    sx={{
                      borderLeft: '3px solid',
                      borderLeftColor: selectedLayer === layer ? 'primary.main' : 'transparent'
                    }}
                  >
                    <ListItemText
                      primary={t(`wintools.layer.${layer}`)}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: selectedLayer === layer ? 700 : 500 }}
                    />
                    <Chip
                      size="small"
                      color={layerBadgeColor(layer)}
                      variant={selectedLayer === layer ? 'filled' : 'outlined'}
                      label={layerCounts[layer] ?? 0}
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>
        </Card>

        {/* Right Area: Search + Layer Educational Callout + Tool Cards Grid */}
        <Stack spacing={1.25} sx={{ minHeight: 0, minWidth: 0 }}>
          {/* Search & Quick Filters */}
          <Card sx={{ flexShrink: 0 }}>
            <CardContent sx={{ py: 1.1, '&:last-child': { pb: 1.1 } }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                alignItems={{ xs: 'stretch', sm: 'center' }}
              >
                <TextField
                  size="small"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('wintools.searchPlaceholder')}
                  sx={{ flex: 1 }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                    endAdornment: query ? (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={() => setQuery('')}>
                          <ClearIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ) : null
                  }}
                />

                <Chip
                  size="small"
                  clickable
                  color={onlyWinX ? 'secondary' : 'default'}
                  variant={onlyWinX ? 'filled' : 'outlined'}
                  label={t('wintools.filter.winx')}
                  onClick={() => setOnlyWinX((v) => !v)}
                />
                <Chip
                  size="small"
                  clickable
                  color={onlyAdmin ? 'primary' : 'default'}
                  variant={onlyAdmin ? 'filled' : 'outlined'}
                  label={t('wintools.filter.admin')}
                  onClick={() => setOnlyAdmin((v) => !v)}
                />
                <Chip
                  size="small"
                  clickable
                  color={onlyFavorites ? 'warning' : 'default'}
                  variant={onlyFavorites ? 'filled' : 'outlined'}
                  icon={onlyFavorites ? <StarIcon sx={{ fontSize: 15 }} /> : <StarBorderIcon sx={{ fontSize: 15 }} />}
                  label={t('wintools.filter.favorites')}
                  onClick={() => setOnlyFavorites((v) => !v)}
                />

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontFamily: MONO_FONT, whiteSpace: 'nowrap' }}
                >
                  {t('wintools.countLabel', { shown: filtered.length, total: tools.length })}
                </Typography>
              </Stack>
            </CardContent>
          </Card>

          {/* Educational Windows Layer Note when viewing a specific layer */}
          {treeMode === 'layer' && selectedLayer !== 'ALL' && (
            <Alert severity="info" sx={{ py: 0.4, flexShrink: 0 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                {t(`wintools.layer.${selectedLayer}`)}
              </Typography>
              <Typography variant="caption">
                {t(`wintools.layerDesc.${selectedLayer}`)}
              </Typography>
            </Alert>
          )}

          {/* Tool Cards Grid */}
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
            {filtered.length === 0 ? (
              <Card>
                <CardContent>
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                    {t('wintools.empty')}
                  </Typography>
                </CardContent>
              </Card>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, minmax(0, 1fr))',
                    xl: 'repeat(3, minmax(0, 1fr))'
                  },
                  gap: 1.25,
                  pb: 1
                }}
              >
                {filtered.map((item) => (
                  <Card
                    key={item.id}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      opacity: item.available ? 1 : 0.68,
                      borderColor: item.isFavorite ? 'warning.main' : undefined
                    }}
                  >
                    <CardContent
                      sx={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                        p: 1.5,
                        '&:last-child': { pb: 1.5 }
                      }}
                    >
                      {/* Top Title + Star + Edit/Delete */}
                      <Stack direction="row" spacing={0.5} alignItems="flex-start" justifyContent="space-between">
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                          {getTitle(item)}
                        </Typography>
                        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                          <IconButton
                            size="small"
                            onClick={() => void handleToggleFavorite(item.id)}
                            aria-label="Favorite"
                          >
                            {item.isFavorite ? (
                              <StarIcon sx={{ fontSize: 17, color: 'warning.main' }} />
                            ) : (
                              <StarBorderIcon sx={{ fontSize: 17 }} />
                            )}
                          </IconButton>
                          {!item.isBuiltIn && (
                            <>
                              <IconButton size="small" onClick={() => openEditDialog(item)}>
                                <EditOutlinedIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => void handleDeleteCustom(item.id)}
                              >
                                <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </>
                          )}
                        </Stack>
                      </Stack>

                      {/* Layer / Win+X / Availability Chips */}
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        <Chip
                          size="small"
                          color={layerBadgeColor(item.layer)}
                          variant="outlined"
                          label={layerShortLabel(item.layer)}
                          sx={{ height: 20, fontSize: '0.68rem', fontFamily: MONO_FONT }}
                        />
                        {item.inWinX && item.layer !== 'winx' && (
                          <Chip
                            size="small"
                            color="secondary"
                            variant="outlined"
                            label="Win+X"
                            sx={{ height: 20, fontSize: '0.68rem', fontFamily: MONO_FONT }}
                          />
                        )}
                        {item.isDynamicAdapter && (
                          <Chip
                            size="small"
                            color="success"
                            variant="filled"
                            label={t('wintools.liveNicBadge')}
                            sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600 }}
                          />
                        )}
                        {!item.available && (
                          <Chip
                            size="small"
                            color="error"
                            variant="outlined"
                            label={item.availabilityNote || t('wintools.unavailable')}
                            sx={{ height: 20, fontSize: '0.68rem' }}
                          />
                        )}
                        {item.launchCount > 0 && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`×${item.launchCount}`}
                            sx={{ height: 20, fontSize: '0.66rem', fontFamily: MONO_FONT }}
                          />
                        )}
                      </Stack>

                      {/* Summary */}
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ lineHeight: 1.45, flex: 1 }}
                      >
                        {getSummary(item)}
                      </Typography>

                      {/* Monospace Win+R Command + Copy */}
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{
                          px: 1,
                          py: 0.45,
                          borderRadius: 1,
                          bgcolor: 'action.hover',
                          border: 1,
                          borderColor: 'divider'
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{
                            fontFamily: MONO_FONT,
                            fontSize: '0.73rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            mr: 0.5
                          }}
                          title={item.runCommand}
                        >
                          {item.runCommand}
                        </Typography>
                        <Tooltip title={copiedId === item.id ? t('wintools.copied') : t('wintools.copyCmd')}>
                          <IconButton size="small" onClick={() => void handleCopyCommand(item)}>
                            {copiedId === item.id ? (
                              <CheckIcon sx={{ fontSize: 14 }} color="success" />
                            ) : (
                              <ContentCopyIcon sx={{ fontSize: 14 }} />
                            )}
                          </IconButton>
                        </Tooltip>
                      </Stack>

                      {/* Action Buttons */}
                      <Stack direction="row" spacing={0.75} sx={{ pt: 0.25 }}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<OpenInNewOutlinedIcon sx={{ fontSize: 15 }} />}
                          disabled={!item.available || launchingId === item.id}
                          onClick={() => void handleLaunch(item, false)}
                          sx={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap' }}
                        >
                          {item.registryKey ? t('wintools.openRegedit') : t('wintools.open')}
                        </Button>

                        {item.registryKey && onOpenInConsole ? (
                          <Tooltip title={t('wintools.readRegistryTooltip')}>
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              onClick={() =>
                                onOpenInConsole({
                                  command: buildRegistryInspectCommand(item.registryKey!),
                                  shell: 'powershell',
                                  sourceTitle: getTitle(item)
                                })
                              }
                              sx={{ flexShrink: 0, px: 1.15, whiteSpace: 'nowrap' }}
                              startIcon={<TerminalOutlinedIcon sx={{ fontSize: 15 }} />}
                            >
                              {t('wintools.readRegistry')}
                            </Button>
                          </Tooltip>
                        ) : item.supportsAdmin ? (
                          <Tooltip title={t('wintools.openAdmin')}>
                            <span>
                              <Button
                                size="small"
                                variant={item.recommendedAdmin ? 'outlined' : 'text'}
                                color="secondary"
                                disabled={!item.available || launchingId === item.id}
                                onClick={() => void handleLaunch(item, true)}
                                sx={{ flexShrink: 0, px: 1.15, whiteSpace: 'nowrap' }}
                                startIcon={<AdminPanelSettingsOutlinedIcon sx={{ fontSize: 16 }} />}
                              >
                                UAC
                              </Button>
                            </span>
                          </Tooltip>
                        ) : null}
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            )}
          </Box>
        </Stack>
      </Box>

      {/* Add / Edit Custom Shortcut Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingId ? t('wintools.dialog.editTitle') : t('wintools.dialog.addTitle')}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                fullWidth
                required
                label={t('wintools.dialog.titleEn')}
                value={form.titleEn}
                onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))}
              />
              <TextField
                size="small"
                fullWidth
                label={t('wintools.dialog.titleRu')}
                value={form.titleRu}
                onChange={(e) => setForm((f) => ({ ...f, titleRu: e.target.value }))}
              />
            </Stack>

            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                fullWidth
                required
                label={t('wintools.dialog.targetPath')}
                value={form.targetPath}
                onChange={(e) => setForm((f) => ({ ...f, targetPath: e.target.value }))}
                InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.82rem' } }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<FolderOpenOutlinedIcon fontSize="small" />}
                onClick={() => void handleBrowse()}
                sx={{ whiteSpace: 'nowrap', height: 40 }}
              >
                {t('wintools.dialog.browse')}
              </Button>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                fullWidth
                label={t('wintools.dialog.args')}
                value={form.args}
                onChange={(e) => setForm((f) => ({ ...f, args: e.target.value }))}
                InputProps={{ sx: { fontFamily: MONO_FONT, fontSize: '0.82rem' } }}
              />
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>{t('wintools.dialog.category')}</InputLabel>
                <Select
                  label={t('wintools.dialog.category')}
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as WindowsToolCategory }))
                  }
                >
                  {VALID_WINDOWS_TOOL_CATEGORIES.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {t(`wintools.cat.${cat}`)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <TextField
              size="small"
              fullWidth
              multiline
              minRows={2}
              label={t('wintools.dialog.summary')}
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
            />

            <TextField
              size="small"
              fullWidth
              label={t('wintools.dialog.tags')}
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            />

            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={form.recommendedAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, recommendedAdmin: e.target.checked }))}
                />
              }
              label={<Typography variant="body2">{t('wintools.dialog.recommendAdmin')}</Typography>}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('wintools.dialog.cancel')}</Button>
          <Button
            variant="contained"
            disabled={!form.titleEn.trim() || !form.targetPath.trim()}
            onClick={() => void handleSaveCustom()}
          >
            {t('wintools.dialog.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
