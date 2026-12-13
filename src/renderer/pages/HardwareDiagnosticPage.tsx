import {
  HardwareView,
  type DeviceTreeSnapshot,
  type HardwareInventory
} from '../../modules/hardware';

export interface HardwareDiagnosticPageProps {
  loadHardware: () => Promise<HardwareInventory>;
  loadDeviceTree: () => Promise<DeviceTreeSnapshot>;
  cachedInventory: HardwareInventory | null;
  onInventoryLoaded: (inventory: HardwareInventory) => void;
  cachedDeviceTree: DeviceTreeSnapshot | null;
  onDeviceTreeLoaded: (snapshot: DeviceTreeSnapshot) => void;
}

/**
 * Thin host wrapper connecting the reusable `src/modules/hardware` module to
 * this application's Hardware tab.
 */
export function HardwareDiagnosticPage({
  loadHardware,
  loadDeviceTree,
  cachedInventory,
  onInventoryLoaded,
  cachedDeviceTree,
  onDeviceTreeLoaded
}: HardwareDiagnosticPageProps) {
  return (
    <HardwareView
      title="Hardware"
      loadHardware={loadHardware}
      loadDeviceTree={loadDeviceTree}
      cachedInventory={cachedInventory}
      onInventoryLoaded={onInventoryLoaded}
      cachedDeviceTree={cachedDeviceTree}
      onDeviceTreeLoaded={onDeviceTreeLoaded}
    />
  );
}
