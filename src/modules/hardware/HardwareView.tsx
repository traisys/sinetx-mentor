import { useCallback, useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Typography
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import DeveloperBoardOutlinedIcon from '@mui/icons-material/DeveloperBoardOutlined';
import MemoryOutlinedIcon from '@mui/icons-material/MemoryOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import TvOutlinedIcon from '@mui/icons-material/TvOutlined';
import LanOutlinedIcon from '@mui/icons-material/LanOutlined';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import BatteryChargingFullOutlinedIcon from '@mui/icons-material/BatteryChargingFullOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import UsbOutlinedIcon from '@mui/icons-material/UsbOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import { DeviceTreeView } from './DeviceTreeView';
import {
  decodeConfigManagerError,
  formatCacheKb,
  formatClockMhz,
  formatHardwareBytes,
  formatHardwareSummaryText,
  formatLinkSpeed,
  formatMotherboardTitle
} from './format';
import type { DeviceTreeSnapshot, HardwareInventory } from './types';

export interface HardwareViewProps {
  /** Host-provided loader (e.g. `() => window.myApi.getHardwareInventory()`). */
  loadHardware: () => Promise<HardwareInventory>;
  /** Optional loader enabling the modern Windows Device Tree tab. */
  loadDeviceTree?: () => Promise<DeviceTreeSnapshot>;
  /** Optional cached inventory held by parent to avoid rescanning on tab switch. */
  cachedInventory?: HardwareInventory | null;
  onInventoryLoaded?: (inventory: HardwareInventory) => void;
  /** Optional cached Device Tree snapshot held by parent. */
  cachedDeviceTree?: DeviceTreeSnapshot | null;
  onDeviceTreeLoaded?: (snapshot: DeviceTreeSnapshot) => void;
  title?: string;
}

type HardwareSubTab = 'summary' | 'devices';

function KeyValueTable({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <Table size="small">
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label} sx={{ '& td': { border: 0, py: 0.65, verticalAlign: 'top' } }}>
            <TableCell sx={{ color: 'text.secondary', width: '40%', pl: 0 }}>{row.label}</TableCell>
            <TableCell sx={{ fontWeight: 500, wordBreak: 'break-word', pr: 0 }}>
              {row.value || '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function OverviewTile({
  label,
  value,
  subtext
}: {
  label: string;
  value: string;
  subtext?: string;
}) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 700, letterSpacing: '0.05em', display: 'block' }}
        >
          {label}
        </Typography>
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, mt: 0.5, wordBreak: 'break-word', lineHeight: 1.3 }}
        >
          {value}
        </Typography>
        {subtext && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35 }}>
            {subtext}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Drop-in Everest-style Hardware Summary + Modern Windows Device Tree view.
 * Theme-aware (MUI Light/Dark) and decoupled from any host-specific IPC API.
 */
export function HardwareView({
  loadHardware,
  loadDeviceTree,
  cachedInventory = null,
  onInventoryLoaded,
  cachedDeviceTree = null,
  onDeviceTreeLoaded,
  title = 'Hardware'
}: HardwareViewProps) {
  const [subTab, setSubTab] = useState<HardwareSubTab>('summary');
  const [inventory, setInventory] = useState<HardwareInventory | null>(cachedInventory);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const scan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadHardware();
      setInventory(next);
      onInventoryLoaded?.(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [loadHardware, onInventoryLoaded]);

  useEffect(() => {
    if (subTab === 'summary' && !inventory && !loading && !error) {
      void scan();
    }
  }, [subTab, inventory, loading, error, scan]);

  const copySummary = useCallback(async () => {
    if (!inventory || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatHardwareSummaryText(inventory));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write may fail if window is unfocused.
    }
  }, [inventory]);

  const primaryCpu = inventory?.processors[0];
  const primaryGpu = inventory?.graphics[0];
  const motherboardTitle = inventory ? formatMotherboardTitle(inventory) : '—';

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={1.5}
      >
        <Box>
          <Typography variant="h6">{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            Windows SMBIOS / CIM hardware summary &amp; Plug and Play device tree.
          </Typography>
        </Box>

        {subTab === 'summary' && (
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            {inventory && (
              <Chip
                size="small"
                label={`Scanned in ${inventory.collectionDurationMs} ms`}
                variant="outlined"
              />
            )}
            <Button
              variant="contained"
              size="small"
              startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <RefreshIcon />}
              onClick={() => void scan()}
              disabled={loading}
            >
              {loading ? 'Scanning...' : 'Refresh Hardware'}
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
              onClick={() => void copySummary()}
              disabled={!inventory}
            >
              {copied ? 'Copied' : 'Copy Summary'}
            </Button>
          </Stack>
        )}
      </Stack>

      {loadDeviceTree && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={subTab}
            onChange={(_e, next: HardwareSubTab) => setSubTab(next)}
            sx={{ minHeight: 38 }}
          >
            <Tab
              value="summary"
              icon={<DashboardOutlinedIcon sx={{ fontSize: 17 }} />}
              iconPosition="start"
              label="Summary"
              sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
            />
            <Tab
              value="devices"
              icon={<AccountTreeOutlinedIcon sx={{ fontSize: 17 }} />}
              iconPosition="start"
              label="Device Tree"
              sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600 }}
            />
          </Tabs>
        </Box>
      )}

      {subTab === 'devices' && loadDeviceTree ? (
        <DeviceTreeView
          loadDeviceTree={loadDeviceTree}
          cachedTree={cachedDeviceTree}
          onTreeLoaded={onDeviceTreeLoaded}
        />
      ) : (
        <>
          {loading && <LinearProgress sx={{ borderRadius: 1 }} />}

          {error && (
            <Alert severity="error" variant="outlined">
              Could not collect hardware information: {error}
            </Alert>
          )}

          {!inventory && loading && (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Querying motherboard, processor, memory modules, graphics, storage and devices...
                </Typography>
              </CardContent>
            </Card>
          )}

          {inventory && (
            <>
              {/* Quick Everest-style top summary strip */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
                  gap: 1.5
                }}
              >
                <OverviewTile
                  label="MOTHERBOARD"
                  value={motherboardTitle}
                  subtext={
                    inventory.bios.version
                      ? `BIOS ${inventory.bios.version}${inventory.bios.releaseDate ? ` · ${inventory.bios.releaseDate}` : ''}`
                      : inventory.motherboard.chassisType
                  }
                />
                <OverviewTile
                  label="PROCESSOR"
                  value={primaryCpu?.name ?? 'Unknown'}
                  subtext={
                    primaryCpu
                      ? `${primaryCpu.cores}C / ${primaryCpu.logicalProcessors}T${primaryCpu.socket ? ` · Socket ${primaryCpu.socket}` : ''}`
                      : undefined
                  }
                />
                <OverviewTile
                  label="MEMORY"
                  value={formatHardwareBytes(inventory.memory.totalCapacityBytes)}
                  subtext={`${inventory.memory.usedSlots} / ${inventory.memory.totalSlots || inventory.memory.usedSlots} slots${
                    inventory.memory.modules[0]?.memoryType &&
                    inventory.memory.modules[0].memoryType !== 'Unknown'
                      ? ` · ${inventory.memory.modules[0].memoryType}`
                      : ''
                  }`}
                />
                <OverviewTile
                  label="GRAPHICS"
                  value={primaryGpu?.name ?? 'Unknown'}
                  subtext={
                    primaryGpu
                      ? `${formatHardwareBytes(primaryGpu.vramBytes)} VRAM${
                          primaryGpu.resolution ? ` · ${primaryGpu.resolution}` : ''
                        }`
                      : undefined
                  }
                />
              </Box>

              {/* Motherboard + Processor side-by-side */}
              <Box
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}
              >
                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <DeveloperBoardOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">MOTHERBOARD, BIOS &amp; SECURITY</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    <KeyValueTable
                      rows={[
                        {
                          label: 'Manufacturer',
                          value: inventory.motherboard.manufacturer || 'Unknown'
                        },
                        { label: 'Board model', value: inventory.motherboard.product || 'Unknown' },
                        {
                          label: 'Board revision',
                          value: inventory.motherboard.version || 'Not reported'
                        },
                        { label: 'Form factor', value: inventory.motherboard.chassisType },
                        {
                          label: 'BIOS / UEFI',
                          value:
                            [
                              inventory.bios.manufacturer,
                              inventory.bios.version,
                              inventory.bios.releaseDate ? `(${inventory.bios.releaseDate})` : ''
                            ]
                              .filter(Boolean)
                              .join(' ') || 'Unknown'
                        },
                        {
                          label: 'SMBIOS version',
                          value: inventory.bios.smbiosVersion || 'Not reported'
                        },
                        {
                          label: 'Boot mode / Secure Boot',
                          value: `${inventory.firmware.firmwareType} · Secure Boot: ${inventory.firmware.secureBoot}`
                        },
                        { label: 'TPM', value: inventory.firmware.tpmStatus }
                      ]}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <MemoryOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">PROCESSOR</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    {inventory.processors.length > 0 ? (
                      <Stack spacing={1.5} divider={<Divider />}>
                        {inventory.processors.map((cpu, idx) => (
                          <KeyValueTable
                            key={`${cpu.name}-${idx}`}
                            rows={[
                              { label: 'Processor name', value: cpu.name },
                              { label: 'Socket', value: cpu.socket || 'Not reported' },
                              {
                                label: 'Cores / Threads',
                                value: `${cpu.cores} physical / ${cpu.logicalProcessors} logical`
                              },
                              { label: 'Max clock', value: formatClockMhz(cpu.maxClockMhz) },
                              { label: 'Current clock', value: formatClockMhz(cpu.currentClockMhz) },
                              {
                                label: 'L2 / L3 cache',
                                value: `${formatCacheKb(cpu.l2CacheKb)} / ${formatCacheKb(cpu.l3CacheKb)}`
                              },
                              { label: 'Architecture', value: cpu.architecture },
                              {
                                label: 'Virtualization',
                                value:
                                  cpu.virtualizationEnabled === null
                                    ? 'Not reported'
                                    : cpu.virtualizationEnabled
                                      ? 'Enabled in firmware'
                                      : 'Disabled in firmware'
                              }
                            ]}
                          />
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No processor information returned.
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              </Box>

              {/* Memory Modules */}
              <Card>
                <CardContent>
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ mb: 1 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <MemoryOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">MEMORY MODULES (RAM)</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Chip
                        size="small"
                        label={`${inventory.memory.usedSlots} / ${inventory.memory.totalSlots || inventory.memory.usedSlots} slots used`}
                        variant="outlined"
                      />
                      <Chip
                        size="small"
                        label={formatHardwareBytes(inventory.memory.totalCapacityBytes)}
                        color="primary"
                        variant="outlined"
                      />
                    </Stack>
                  </Stack>
                  <Divider sx={{ mb: 1 }} />
                  {inventory.memory.modules.length > 0 ? (
                    <Box sx={{ overflowX: 'auto' }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ '& th': { color: 'text.secondary', fontWeight: 600 } }}>
                            <TableCell sx={{ pl: 0 }}>Slot</TableCell>
                            <TableCell>Capacity</TableCell>
                            <TableCell>Type</TableCell>
                            <TableCell>Speed</TableCell>
                            <TableCell>Manufacturer</TableCell>
                            <TableCell sx={{ pr: 0 }}>Part Number</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {inventory.memory.modules.map((mod, idx) => (
                            <TableRow
                              key={`${mod.locator}-${idx}`}
                              sx={{ '&:last-child td': { border: 0 } }}
                            >
                              <TableCell sx={{ pl: 0, fontWeight: 500 }}>
                                {mod.locator || mod.bankLabel || `Slot ${idx + 1}`}
                              </TableCell>
                              <TableCell>{formatHardwareBytes(mod.capacityBytes)}</TableCell>
                              <TableCell>
                                {[mod.memoryType, mod.formFactor].filter(Boolean).join(' ')}
                              </TableCell>
                              <TableCell>
                                {mod.configuredSpeedMhz || mod.speedMhz
                                  ? `${mod.configuredSpeedMhz || mod.speedMhz} MHz`
                                  : '—'}
                              </TableCell>
                              <TableCell>{mod.manufacturer || '—'}</TableCell>
                              <TableCell
                                sx={{ pr: 0, fontFamily: 'monospace', fontSize: '0.8rem' }}
                              >
                                {mod.partNumber || '—'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No individual RAM stick metadata reported by SMBIOS.
                    </Typography>
                  )}
                </CardContent>
              </Card>

              {/* Graphics + Storage */}
              <Box
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}
              >
                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <TvOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">GRAPHICS &amp; MONITORS</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    {inventory.graphics.length > 0 ? (
                      <Stack spacing={1.5} divider={<Divider />}>
                        {inventory.graphics.map((gpu, idx) => (
                          <KeyValueTable
                            key={`${gpu.name}-${idx}`}
                            rows={[
                              { label: 'Adapter', value: gpu.name },
                              { label: 'Video RAM', value: formatHardwareBytes(gpu.vramBytes) },
                              {
                                label: 'Driver',
                                value:
                                  [gpu.driverVersion, gpu.driverDate ? `(${gpu.driverDate})` : '']
                                    .filter(Boolean)
                                    .join(' ') || 'Unknown'
                              },
                              {
                                label: 'Display mode',
                                value: gpu.resolution
                                  ? `${gpu.resolution}${gpu.refreshRateHz ? ` @ ${gpu.refreshRateHz} Hz` : ''}`
                                  : 'Inactive / headless'
                              },
                              { label: 'Status', value: gpu.status }
                            ]}
                          />
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No display adapters detected.
                      </Typography>
                    )}

                    {inventory.monitors.length > 0 && (
                      <>
                        <Divider sx={{ my: 1.5 }} />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}
                        >
                          CONNECTED MONITORS (EDID)
                        </Typography>
                        <Stack spacing={0.5}>
                          {inventory.monitors.map((mon, idx) => (
                            <Stack
                              key={`${mon.model}-${idx}`}
                              direction="row"
                              justifyContent="space-between"
                              spacing={1}
                            >
                              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                {[mon.manufacturer, mon.model].filter(Boolean).join(' ') ||
                                  'Monitor'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {[
                                  mon.yearOfManufacture ? `Year ${mon.yearOfManufacture}` : '',
                                  mon.serialNumber ? `S/N ${mon.serialNumber}` : ''
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || 'EDID OK'}
                              </Typography>
                            </Stack>
                          ))}
                        </Stack>
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <StorageOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">STORAGE DRIVES</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    {inventory.storage.length > 0 ? (
                      <Stack spacing={1.25} divider={<Divider />}>
                        {inventory.storage.map((drive, idx) => (
                          <Box key={`${drive.model}-${idx}`}>
                            <Stack
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              spacing={1}
                            >
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {drive.model}
                              </Typography>
                              <Chip
                                size="small"
                                label={formatHardwareBytes(drive.sizeBytes)}
                                variant="outlined"
                              />
                            </Stack>
                            <Typography variant="caption" color="text.secondary" component="div">
                              {[
                                drive.mediaType,
                                drive.busType || drive.interfaceType,
                                `${drive.partitions} partition(s)`,
                                drive.healthStatus || drive.status
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No physical storage drives reported.
                      </Typography>
                    )}

                    {inventory.volumes.length > 0 && (
                      <>
                        <Divider sx={{ my: 1.5 }} />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}
                        >
                          LOGICAL VOLUMES
                        </Typography>
                        <Stack spacing={0.5}>
                          {inventory.volumes.map((vol) => (
                            <Stack
                              key={vol.driveLetter}
                              direction="row"
                              justifyContent="space-between"
                              spacing={1}
                            >
                              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                {vol.driveLetter} {vol.label ? `(${vol.label})` : ''} ·{' '}
                                {vol.fileSystem || 'RAW'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {formatHardwareBytes(vol.freeBytes)} free /{' '}
                                {formatHardwareBytes(vol.sizeBytes)}
                              </Typography>
                            </Stack>
                          ))}
                        </Stack>
                      </>
                    )}
                  </CardContent>
                </Card>
              </Box>

              {/* Network + Audio */}
              <Box
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}
              >
                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <LanOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">NETWORK ADAPTERS</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    {inventory.network.length > 0 ? (
                      <Stack spacing={1} divider={<Divider />}>
                        {inventory.network.map((nic, idx) => (
                          <Box key={`${nic.name}-${idx}`}>
                            <Stack direction="row" justifyContent="space-between" spacing={1}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {nic.name}
                              </Typography>
                              <Chip
                                size="small"
                                label={nic.status}
                                color={nic.status === 'Connected' ? 'success' : 'default'}
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              {[
                                nic.manufacturer,
                                nic.macAddress,
                                nic.speedMbps > 0 ? formatLinkSpeed(nic.speedMbps) : ''
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No physical network adapters detected.
                      </Typography>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <VolumeUpOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">AUDIO DEVICES</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    {inventory.audio.length > 0 ? (
                      <Stack spacing={1} divider={<Divider />}>
                        {inventory.audio.map((dev, idx) => (
                          <Box key={`${dev.name}-${idx}`}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {dev.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {[dev.manufacturer, dev.status].filter(Boolean).join(' · ')}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No audio devices detected.
                      </Typography>
                    )}
                  </CardContent>
                </Card>
              </Box>

              {/* Laptop Battery card (auto-hidden on desktops) */}
              {inventory.batteries.length > 0 && (
                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <BatteryChargingFullOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="subtitle2">BATTERY</Typography>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    <Stack spacing={1} divider={<Divider />}>
                      {inventory.batteries.map((bat, idx) => (
                        <Stack
                          key={`${bat.name}-${idx}`}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                        >
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {bat.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Status: {bat.status}
                              {bat.estimatedRunMinutes
                                ? ` · ~${bat.estimatedRunMinutes} min remaining`
                                : ''}
                            </Typography>
                          </Box>
                          {bat.chargePercent !== null && (
                            <Chip
                              size="small"
                              label={`${bat.chargePercent}%`}
                              color="primary"
                              variant="outlined"
                            />
                          )}
                        </Stack>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              )}

              {/* Quick Controllers & Problem Devices summary */}
              <Accordion
                defaultExpanded={inventory.problemDevices.length > 0}
                disableGutters
                elevation={0}
                sx={{ borderRadius: '10px !important', '&::before': { display: 'none' } }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                    <UsbOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="subtitle2">
                      SYSTEM CONTROLLERS &amp; DEVICE HEALTH
                    </Typography>
                    {inventory.problemDevices.length > 0 ? (
                      <Chip
                        size="small"
                        icon={<WarningAmberOutlinedIcon />}
                        label={`${inventory.problemDevices.length} problem device(s)`}
                        color="warning"
                        variant="outlined"
                      />
                    ) : (
                      <Chip
                        size="small"
                        icon={<CheckCircleOutlineIcon />}
                        label="All PnP devices healthy"
                        color="success"
                        variant="outlined"
                      />
                    )}
                    <Chip
                      size="small"
                      label={`${inventory.controllers.length} controllers`}
                      variant="outlined"
                    />
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  {inventory.problemDevices.length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <Alert severity="warning" variant="outlined" sx={{ mb: 1 }}>
                        Windows Device Manager reports devices with non-zero error codes:
                      </Alert>
                      <Stack spacing={0.75}>
                        {inventory.problemDevices.map((dev, idx) => (
                          <Box key={`${dev.name}-${idx}`}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {dev.name} ({dev.deviceClass})
                            </Typography>
                            <Typography variant="caption" color="warning.main">
                              {decodeConfigManagerError(dev.errorCode)}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                      <Divider sx={{ my: 1.5 }} />
                    </Box>
                  )}

                  {inventory.controllers.length > 0 ? (
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ '& th': { color: 'text.secondary', fontWeight: 600 } }}>
                          <TableCell sx={{ pl: 0, width: '20%' }}>Category</TableCell>
                          <TableCell>Device</TableCell>
                          <TableCell sx={{ pr: 0, width: '25%' }}>Manufacturer</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {inventory.controllers.map((ctrl, idx) => (
                          <TableRow
                            key={`${ctrl.category}-${ctrl.name}-${idx}`}
                            sx={{ '&:last-child td': { border: 0 } }}
                          >
                            <TableCell sx={{ pl: 0, color: 'text.secondary' }}>
                              {ctrl.category}
                            </TableCell>
                            <TableCell sx={{ fontWeight: 500 }}>{ctrl.name}</TableCell>
                            <TableCell sx={{ pr: 0, color: 'text.secondary' }}>
                              {ctrl.manufacturer || '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No bus or USB controllers enumerated.
                    </Typography>
                  )}
                </AccordionDetails>
              </Accordion>
            </>
          )}
        </>
      )}
    </Stack>
  );
}
