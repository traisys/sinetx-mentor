# Reusable Hardware Module (`src/modules/hardware`)

Self-contained **Everest-style Hardware Summary + Modern Windows Device Tree** module for Electron + React + TypeScript + Material UI applications.

- **Windows 10 & Windows 11 (24H2+) compatible:** uses read-only `Get-CimInstance` and `Get-PnpDevice` (no `wmic.exe`, no `-ExecutionPolicy Bypass`, no administrator rights, no kernel drivers).
- **Two views in one drop-in component:**
  - **Summary:** Motherboard, BIOS, UEFI / Secure Boot / TPM, Processor, per-stick RAM (DDR3–DDR5/LPDDR5), Graphics (64-bit VRAM), EDID Monitors, Storage & Volumes, Network, Audio, Battery (laptops), Controllers.
  - **Device Tree:** Searchable, filterable Plug & Play tree (All / Problems / Show hidden) with a right-hand Device Inspector (driver version/date/provider/INF/signature + copyable Device Instance ID).
- **Decoupled from host app:** UI accepts `loadHardware` and optional `loadDeviceTree` props and inherits the host MUI Light/Dark theme.

## Dropping into another Electron project

1. Copy `src/modules/hardware/` (and optionally `tests/hardware.test.ts`).
2. **Main process:**
   ```ts
   import { ipcMain } from 'electron';
   import { registerHardwareIpc } from './modules/hardware/ipc';
   registerHardwareIpc(ipcMain);
   ```
3. **Preload bridge:**
   ```ts
   getHardwareInventory: () => ipcRenderer.invoke('hardware:get'),
   getHardwareDevices: () => ipcRenderer.invoke('hardware:devices')
   ```
4. **Renderer page/tab:**
   ```tsx
   import { HardwareView } from './modules/hardware';
   <HardwareView
     loadHardware={() => window.myApi.getHardwareInventory()}
     loadDeviceTree={() => window.myApi.getHardwareDevices()}
   />
   ```
