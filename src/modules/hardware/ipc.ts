import type { IpcMain } from 'electron';
import { collectDeviceTree, collectHardwareInventory } from './collector';
import {
  HARDWARE_DEVICES_IPC_CHANNEL,
  HARDWARE_IPC_CHANNEL,
  type DeviceTreeSnapshot,
  type HardwareInventory
} from './types';

export { HARDWARE_DEVICES_IPC_CHANNEL, HARDWARE_IPC_CHANNEL };

export interface HardwareIpcHooks {
  onInventoryCollected?: (inventory: HardwareInventory) => void;
  onDeviceTreeCollected?: (snapshot: DeviceTreeSnapshot) => void;
}

/**
 * Drop-in main-process IPC registration for the reusable Hardware module.
 * Registers both the Everest-style Summary (`hardware:get`) and the Windows
 * Device Tree (`hardware:devices`) handlers.
 */
export function registerHardwareIpc(ipcMain: IpcMain, hooks?: HardwareIpcHooks): void {
  ipcMain.handle(HARDWARE_IPC_CHANNEL, async (): Promise<HardwareInventory> => {
    const inventory = await collectHardwareInventory();
    hooks?.onInventoryCollected?.(inventory);
    return inventory;
  });

  ipcMain.handle(HARDWARE_DEVICES_IPC_CHANNEL, async (): Promise<DeviceTreeSnapshot> => {
    const snapshot = await collectDeviceTree();
    hooks?.onDeviceTreeCollected?.(snapshot);
    return snapshot;
  });
}
