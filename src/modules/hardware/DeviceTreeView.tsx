import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControlLabel,
  InputAdornment,
  LinearProgress,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutline';
import TvOutlinedIcon from '@mui/icons-material/TvOutlined';
import MemoryOutlinedIcon from '@mui/icons-material/MemoryOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import LanOutlinedIcon from '@mui/icons-material/LanOutlined';
import UsbOutlinedIcon from '@mui/icons-material/UsbOutlined';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined';
import MouseOutlinedIcon from '@mui/icons-material/MouseOutlined';
import BluetoothOutlinedIcon from '@mui/icons-material/BluetoothOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import BatteryChargingFullOutlinedIcon from '@mui/icons-material/BatteryChargingFullOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import DeveloperBoardOutlinedIcon from '@mui/icons-material/DeveloperBoardOutlined';
import DevicesOtherOutlinedIcon from '@mui/icons-material/DevicesOtherOutlined';
import { decodeConfigManagerError, formatDeviceTreeText } from './format';
import type { DeviceTreeCategory, DeviceTreeEntry, DeviceTreeSnapshot } from './types';

export interface DeviceTreeViewProps {
  loadDeviceTree: () => Promise<DeviceTreeSnapshot>;
  cachedTree?: DeviceTreeSnapshot | null;
  onTreeLoaded?: (snapshot: DeviceTreeSnapshot) => void;
}

type FilterMode = 'all' | 'problems';

function CategoryIcon({ deviceClass }: { deviceClass: string }) {
  switch (deviceClass) {
    case 'Display':
    case 'Monitor':
      return <TvOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Processor':
    case 'Memory':
      return <MemoryOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'DiskDrive':
    case 'Volume':
    case 'HDC':
    case 'SCSIAdapter':
    case 'CDROM':
      return <StorageOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Net':
      return <LanOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'USB':
    case 'USBDevice':
      return <UsbOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'MEDIA':
    case 'AudioEndpoint':
      return <VolumeUpOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Keyboard':
      return <KeyboardOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Mouse':
      return <MouseOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Bluetooth':
      return <BluetoothOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Printer':
    case 'PrintQueue':
      return <PrintOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'Battery':
      return <BatteryChargingFullOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'SecurityDevices':
    case 'Biometric':
      return <SecurityOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    case 'System':
    case 'Firmware':
    case 'Computer':
      return <DeveloperBoardOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
    default:
      return <DevicesOtherOutlinedIcon sx={{ fontSize: 17 }} color="primary" />;
  }
}

function DeviceStatusBadge({ device }: { device: DeviceTreeEntry }) {
  if (device.errorCode !== 0 && device.errorCode !== 45) {
    return device.errorCode === 22 ? (
      <PauseCircleOutlineIcon sx={{ fontSize: 15, color: 'text.disabled', flexShrink: 0 }} />
    ) : (
      <WarningAmberIcon sx={{ fontSize: 15, color: 'warning.main', flexShrink: 0 }} />
    );
  }
  if (!device.present) {
    return <PauseCircleOutlineIcon sx={{ fontSize: 15, color: 'text.disabled', flexShrink: 0 }} />;
  }
  return <CheckCircleIcon sx={{ fontSize: 14, color: 'success.main', flexShrink: 0 }} />;
}

/**
 * Modern two-pane Windows Device Manager view:
 *  - Left: searchable, filterable collapsible PnP device tree by class
 *  - Right: live Device Inspector with driver metadata & copyable Hardware ID
 */
export function DeviceTreeView({
  loadDeviceTree,
  cachedTree = null,
  onTreeLoaded
}: DeviceTreeViewProps) {
  const [tree, setTree] = useState<DeviceTreeSnapshot | null>(cachedTree);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showHidden, setShowHidden] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<DeviceTreeEntry | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedTree, setCopiedTree] = useState(false);

  const scan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadDeviceTree();
      setTree(next);
      onTreeLoaded?.(next);
      // Auto-expand core hardware branches and any category with problem devices.
      const defaultOpen = new Set(['Display', 'Processor', 'DiskDrive', 'Net', 'MEDIA', 'Monitor']);
      const initialExpanded: Record<string, boolean> = {};
      for (const cat of next.categories) {
        if (defaultOpen.has(cat.id) || cat.problemCount > 0) {
          initialExpanded[cat.id] = true;
        }
      }
      setExpanded(initialExpanded);
      const firstDevice =
        next.categories.find((c) => c.id === 'Display')?.devices[0] ??
        next.categories[0]?.devices[0] ??
        null;
      setSelected((prev) => {
        if (!prev) return firstDevice;
        for (const cat of next.categories) {
          const match = cat.devices.find((d) => d.instanceId === prev.instanceId);
          if (match) return match;
        }
        return firstDevice;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [loadDeviceTree, onTreeLoaded]);

  useEffect(() => {
    if (!tree && !loading && !error) {
      void scan();
    }
  }, [tree, loading, error, scan]);

  const filteredCategories: DeviceTreeCategory[] = useMemo(() => {
    if (!tree) return [];
    const needle = search.trim().toLowerCase();
    const out: DeviceTreeCategory[] = [];
    for (const cat of tree.categories) {
      const devices = cat.devices.filter((dev) => {
        if (!showHidden && !dev.present) return false;
        if (filterMode === 'problems' && (dev.errorCode === 0 || dev.errorCode === 45)) {
          return false;
        }
        if (!needle) return true;
        return (
          dev.name.toLowerCase().includes(needle) ||
          dev.manufacturer.toLowerCase().includes(needle) ||
          dev.instanceId.toLowerCase().includes(needle) ||
          dev.driverProvider.toLowerCase().includes(needle) ||
          dev.service.toLowerCase().includes(needle) ||
          cat.label.toLowerCase().includes(needle)
        );
      });
      if (devices.length > 0) {
        out.push({
          ...cat,
          devices,
          problemCount: devices.filter((d) => d.errorCode !== 0 && d.errorCode !== 45).length,
          hiddenCount: devices.filter((d) => !d.present).length
        });
      }
    }
    return out;
  }, [tree, search, filterMode, showHidden]);

  const visibleCount = useMemo(
    () => filteredCategories.reduce((sum, cat) => sum + cat.devices.length, 0),
    [filteredCategories]
  );

  const toggleCategory = useCallback((id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const expandAll = useCallback(() => {
    const next: Record<string, boolean> = {};
    for (const cat of filteredCategories) next[cat.id] = true;
    setExpanded(next);
  }, [filteredCategories]);

  const collapseAll = useCallback(() => {
    setExpanded({});
  }, []);

  const copyInstanceId = useCallback(async () => {
    if (!selected?.instanceId || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(selected.instanceId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, [selected]);

  const copyTree = useCallback(async () => {
    if (!tree || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatDeviceTreeText(tree));
      setCopiedTree(true);
      setTimeout(() => setCopiedTree(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, [tree]);

  const isSearching = search.trim().length > 0;

  return (
    <Stack spacing={2}>
      {/* Filter & action toolbar */}
      <Card>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', md: 'center' }}
            justifyContent="space-between"
          >
            <TextField
              size="small"
              placeholder="Search device, vendor, driver or VEN/DEV ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flex: 1, minWidth: 220 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                )
              }}
            />

            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={filterMode}
                onChange={(_e, val: FilterMode | null) => {
                  if (val) setFilterMode(val);
                }}
              >
                <ToggleButton value="all" sx={{ textTransform: 'none', px: 1.25 }}>
                  All ({tree ? (showHidden ? tree.totalDevices : tree.presentDevices) : 0})
                </ToggleButton>
                <ToggleButton value="problems" sx={{ textTransform: 'none', px: 1.25 }}>
                  Problems ({tree?.problemDevices ?? 0})
                </ToggleButton>
              </ToggleButtonGroup>

              <FormControlLabel
                sx={{ ml: 0.5, mr: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={showHidden}
                    onChange={(e) => setShowHidden(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" color="text.secondary">
                    Show hidden ({tree?.hiddenDevices ?? 0})
                  </Typography>
                }
              />

              <Tooltip title="Expand all branches">
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={expandAll}
                    disabled={filteredCategories.length === 0}
                    sx={{ minWidth: 0, px: 1 }}
                  >
                    <UnfoldMoreIcon fontSize="small" />
                  </Button>
                </span>
              </Tooltip>
              <Tooltip title="Collapse all branches">
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={collapseAll}
                    disabled={filteredCategories.length === 0}
                    sx={{ minWidth: 0, px: 1 }}
                  >
                    <UnfoldLessIcon fontSize="small" />
                  </Button>
                </span>
              </Tooltip>

              <Button
                size="small"
                variant="contained"
                startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <RefreshIcon />}
                onClick={() => void scan()}
                disabled={loading}
              >
                {loading ? 'Scanning...' : 'Refresh'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={copiedTree ? <CheckIcon /> : <ContentCopyIcon />}
                onClick={() => void copyTree()}
                disabled={!tree}
              >
                {copiedTree ? 'Copied' : 'Copy Tree'}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {loading && <LinearProgress sx={{ borderRadius: 1 }} />}

      {error && (
        <Alert severity="error" variant="outlined">
          Could not enumerate Windows devices: {error}
        </Alert>
      )}

      {!tree && loading && (
        <Card>
          <CardContent sx={{ py: 4, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Enumerating Plug and Play devices and signed drivers...
            </Typography>
          </CardContent>
        </Card>
      )}

      {tree && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.15fr 0.85fr' },
            gap: 2,
            alignItems: 'start'
          }}
        >
          {/* Left pane: Device Tree */}
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ px: 0.5, mb: 1 }}
              >
                <Typography variant="subtitle2">
                  DEVICE TREE ({filteredCategories.length} categories · {visibleCount} devices)
                </Typography>
                <Chip
                  size="small"
                  label={`${tree.collectionDurationMs} ms`}
                  variant="outlined"
                  sx={{ height: 20, fontSize: '0.7rem' }}
                />
              </Stack>
              <Divider sx={{ mb: 1 }} />

              {filteredCategories.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                  No devices match the current filter.
                </Typography>
              ) : (
                <Box
                  sx={{
                    maxHeight: '58vh',
                    overflowY: 'auto',
                    pr: 0.5,
                    userSelect: 'none'
                  }}
                >
                  {filteredCategories.map((cat) => {
                    const isOpen = isSearching || Boolean(expanded[cat.id]);
                    return (
                      <Box key={cat.id} sx={{ mb: 0.25 }}>
                        <Box
                          component="button"
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          sx={{
                            width: '100%',
                            border: 0,
                            borderRadius: 1,
                            px: 0.75,
                            py: 0.65,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.75,
                            cursor: 'pointer',
                            bgcolor: 'transparent',
                            color: 'text.primary',
                            textAlign: 'left',
                            fontFamily: 'inherit',
                            '&:hover': { bgcolor: 'action.hover' }
                          }}
                        >
                          {isOpen ? (
                            <KeyboardArrowDownIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
                          ) : (
                            <KeyboardArrowRightIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
                          )}
                          <CategoryIcon deviceClass={cat.id} />
                          <Typography
                            variant="body2"
                            noWrap
                            sx={{ fontWeight: 600, flex: 1, fontSize: '0.84rem' }}
                          >
                            {cat.label}
                          </Typography>
                          {cat.problemCount > 0 && (
                            <Chip
                              size="small"
                              label={`${cat.problemCount} issue`}
                              color="warning"
                              variant="outlined"
                              sx={{ height: 18, fontSize: '0.68rem' }}
                            />
                          )}
                          <Typography variant="caption" color="text.secondary" sx={{ pr: 0.5 }}>
                            {cat.devices.length}
                          </Typography>
                        </Box>

                        <Collapse in={isOpen} unmountOnExit>
                          <Box sx={{ pl: 2.75, py: 0.25 }}>
                            {cat.devices.map((dev) => {
                              const isSelected = selected?.instanceId === dev.instanceId;
                              return (
                                <Box
                                  key={dev.instanceId || dev.name}
                                  component="button"
                                  type="button"
                                  onClick={() => setSelected(dev)}
                                  sx={{
                                    width: '100%',
                                    border: 0,
                                    borderRadius: 1,
                                    px: 1,
                                    py: 0.55,
                                    mb: 0.2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    fontFamily: 'inherit',
                                    opacity: dev.present ? 1 : 0.62,
                                    bgcolor: isSelected ? 'action.selected' : 'transparent',
                                    color: isSelected ? 'primary.light' : 'text.primary',
                                    '&:hover': {
                                      bgcolor: isSelected ? 'action.selected' : 'action.hover'
                                    }
                                  }}
                                >
                                  <DeviceStatusBadge device={dev} />
                                  <Typography
                                    variant="body2"
                                    noWrap
                                    sx={{
                                      flex: 1,
                                      fontSize: '0.81rem',
                                      fontWeight: isSelected ? 600 : 400
                                    }}
                                  >
                                    {dev.name}
                                  </Typography>
                                  {!dev.present && (
                                    <Typography variant="caption" color="text.disabled">
                                      hidden
                                    </Typography>
                                  )}
                                </Box>
                              );
                            })}
                          </Box>
                        </Collapse>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Right pane: Device Inspector */}
          <Card sx={{ position: { lg: 'sticky' }, top: { lg: 16 } }}>
            <CardContent>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                DEVICE INSPECTOR
              </Typography>
              <Divider sx={{ mb: 1.5 }} />

              {!selected ? (
                <Typography variant="body2" color="text.secondary">
                  Select a device in the tree to inspect its properties, driver version and
                  hardware ID.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                      {selected.name}
                    </Typography>
                    <Stack direction="row" spacing={0.75} sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>
                      <Chip size="small" label={selected.categoryLabel} variant="outlined" />
                      <Chip size="small" label={selected.busType} variant="outlined" />
                      {selected.errorCode !== 0 && selected.errorCode !== 45 ? (
                        <Chip
                          size="small"
                          label={selected.errorCode === 22 ? 'Disabled' : `Error Code ${selected.errorCode}`}
                          color={selected.errorCode === 22 ? 'default' : 'warning'}
                          variant="outlined"
                        />
                      ) : !selected.present ? (
                        <Chip size="small" label="Not connected (hidden)" variant="outlined" />
                      ) : (
                        <Chip size="small" label="Working properly" color="success" variant="outlined" />
                      )}
                    </Stack>
                  </Box>

                  {selected.errorCode !== 0 && selected.errorCode !== 45 && (
                    <Alert
                      severity={selected.errorCode === 22 ? 'info' : 'warning'}
                      variant="outlined"
                    >
                      {decodeConfigManagerError(selected.errorCode)}
                    </Alert>
                  )}

                  <Table size="small">
                    <TableBody>
                      {[
                        { label: 'Manufacturer', value: selected.manufacturer || 'Not reported' },
                        { label: 'Device class', value: selected.deviceClass || 'Other' },
                        { label: 'Bus / Enumerator', value: selected.busType },
                        {
                          label: 'Presence',
                          value: selected.present ? 'Connected' : 'Disconnected (hidden)'
                        },
                        { label: 'Kernel service', value: selected.service || 'None' }
                      ].map((row) => (
                        <TableRow
                          key={row.label}
                          sx={{ '& td': { border: 0, py: 0.5, verticalAlign: 'top' } }}
                        >
                          <TableCell sx={{ color: 'text.secondary', width: '40%', pl: 0 }}>
                            {row.label}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 500, pr: 0, wordBreak: 'break-word' }}>
                            {row.value}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  <Divider />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    DRIVER DETAILS
                  </Typography>
                  <Table size="small">
                    <TableBody>
                      {[
                        { label: 'Provider', value: selected.driverProvider || 'Not reported' },
                        { label: 'Driver version', value: selected.driverVersion || 'Not reported' },
                        { label: 'Driver date', value: selected.driverDate || 'Not reported' },
                        { label: 'INF file', value: selected.infName || 'Not reported' },
                        {
                          label: 'Digital signature',
                          value:
                            selected.isSigned === null
                              ? 'Not reported'
                              : selected.isSigned
                                ? 'Signed'
                                : 'Unsigned'
                        }
                      ].map((row) => (
                        <TableRow
                          key={row.label}
                          sx={{ '& td': { border: 0, py: 0.5, verticalAlign: 'top' } }}
                        >
                          <TableCell sx={{ color: 'text.secondary', width: '40%', pl: 0 }}>
                            {row.label}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 500, pr: 0, wordBreak: 'break-word' }}>
                            {row.value}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {selected.instanceId && (
                    <>
                      <Divider />
                      <Stack direction="row" alignItems="center" justifyContent="space-between">
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                          DEVICE INSTANCE ID
                        </Typography>
                        <Button
                          size="small"
                          startIcon={copiedId ? <CheckIcon /> : <ContentCopyIcon />}
                          onClick={() => void copyInstanceId()}
                          sx={{ py: 0, minHeight: 24, fontSize: '0.75rem' }}
                        >
                          {copiedId ? 'Copied' : 'Copy ID'}
                        </Button>
                      </Stack>
                      <Box
                        sx={{
                          p: 1,
                          borderRadius: 1,
                          bgcolor: 'action.hover',
                          fontFamily: 'monospace',
                          fontSize: '0.75rem',
                          wordBreak: 'break-all',
                          userSelect: 'all'
                        }}
                      >
                        {selected.instanceId}
                      </Box>
                    </>
                  )}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Box>
      )}
    </Stack>
  );
}
