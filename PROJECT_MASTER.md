# SiNETx — Project Master Specification

## Metadata

| Field | Value |
| --- | --- |
| Project Name | `SiNETx` |
| Full Product Name | `SiNETx — Network Analysis Studio` |
| Package Slug | `sinetx` |
| Application ID | `com.bavanet.sinetx` |
| Active Milestone Version | `1.4.1` (Windows Admin Tools Hub, Localized Regedit Jump Fix & UI Polish) |
| Previous Verified Releases | `v0.1.0` → `v1.0.0` (GA), `v1.1.0` (Documentation), `v1.2.0` (Knowledge Base), `v1.3.0` (PowerShell Console) |
| Author / Copyright | `BavaNET / AI BavaAgents` |
| UI Languages | `English` (default) and `Русский` (runtime switchable, persisted in SQLite) |

---

## 1. Active Milestone Scope — `v1.4.0` (Windows Tools Hub)

Adds a dedicated **Windows Tools** (`Инструменты Windows`) workspace in the main Sidebar navigation right after **Network Diagnostics**, giving network engineers and Windows sysadmins one structured, searchable, two-mode launchpad for all essential Windows administration applets (`Win+X`, `*.msc`, `*.cpl`, `ms-settings:`, `System32`) plus personal custom shortcuts:

1. **47 Curated Bilingual Windows Engineering & Admin Tools + Live Host NIC Registry Jumps (`EN` + `RU`):**
   - Organized into 7 clear operational categories (*Network & Adapters*, *Firewall & Security*, *Users, Services & Tasks*, *System, Disks & Hardware (Win+X)*, *Monitoring & Event Logs*, *Remote Access, SMB & System*, and **Windows Registry Quick-Jumps**) plus *My Shortcuts*.
   - Automatically discovers the host's live Windows network adapters (`Get-NetAdapter` `InterfaceGuid`) to generate 1-click Registry jumps straight into each NIC's `Tcpip\Parameters\Interfaces\{GUID}` branch, plus a read-only **"Read"** button into the PowerShell Console.
   - Dual navigation view: switch between **"By Engineer Task"** and **"By Windows Layer"** (`Win+X`, `MMC *.msc`, `Control Panel *.cpl`, `Windows Settings ms-settings:`, `System32`, `Registry`, `Custom`) with real `System32` availability probing.
2. **ShellExecute Safe Launch + Direct Regedit Jump + Explicit Administrator (UAC):**
   - Launches Windows applets via `ShellExecuteExW` (`Start-Process`, `shell: false`) so UAC-manifested executables (`perfmon /rel`, `resmon`, `regedit`, `taskmgr`, `mmc`) open cleanly without `EACCES` or uncaught exceptions.
   - Registry jumps write `Computer\<keyPath>` to `HKCU\...\Applets\Regedit\LastKey` and open `regedit.exe -m` expanded straight at that node.
3. **Favorites, Recent Usage & Custom User Shortcuts (`SQLite`):**
   - Pin favorite tools to a quick-access bar at the top, track launch usage, and add/edit/delete personal custom shortcuts (e.g., PuTTY, WinBox, WinSCP, Wireshark, scripts, folders) using a native Windows file picker (`wintools:browse`).

---

## 2. Functional requirements (`v1.4.0`)

Carries forward `F01`–`F65` and adds `v1.4.0` requirements (`F66`–`F69`):

- **F66 — Curated Bilingual Windows Admin Catalog & Availability Detection:** Provide 42 EN/RU Windows networking & sysadmin tools across 6 categories and 5 Windows layers with real `System32` availability checks.
- **F67 — Safe Allowlisted Launcher & Explicit UAC Elevation:** Launch built-in tools strictly by `toolId` and custom shortcuts by validated local path, supporting explicit on-demand Administrator (UAC) launch without `-ExecutionPolicy Bypass` or `shell: true`.
- **F68 — SQLite Favorites, Usage Tracking & Custom Shortcuts CRUD:** Persist favorites (`windows_tools_favorites`), custom shortcuts (`windows_tools_custom`), and launch counters (`windows_tools_usage`) in `sinetx.sqlite`, with native file browsing.
- **F69 — Windows Tools UI & Main Sidebar Placement:** Place lazy-loaded `WindowsToolsView` right after `Network Diagnostics` in `AppShell` with Task/Layer tree switch, Favorites strip, search/filter, `Win+R` copy, Add/Edit Shortcut dialog, and 100% EN/RU parity.
