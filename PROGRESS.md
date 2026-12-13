# Development Progress Log — SiNETx

## Project state

| Field | Value |
| --- | --- |
| Project | `SiNETx` (`SiNETx — Network Analysis Studio`) |
| Active milestone | `1.4.1` (Windows Admin Tools Hub — Localized Regedit Jump Fix & Compact RU Button Fit) |
| Last verified milestone | `v1.4.1` local build verified (`136/136` Vitest, `87` IPC channels/events, zero Vite warnings, localized `Компьютер\HKEY_...` Regedit `LastKey` verified, stamped `v1.4.1` NSIS & Portable EXE) |
| Overall status | `v1.4.1` complete — ready for owner interactive verification and commit |
| Next concrete action | Owner interactive test of Regedit quick-jump & `"Проч."` button fit, then `v1.4.1` commit |

## Completed Releases

| Release | Stage | Status | Key Verification Evidence |
| --- | --- | --- | --- |
| `v0.1.0`–`v1.0.0` | Stages 0–6c & Release 1.0 GA | COMPLETE (Committed) | `122/122` tests, 68 IPC channels, all 8 workspace modules + stress & security audits |
| `v1.1.0` | Built-in Interactive Documentation & Contextual Help + Top `EN/RU` Toggle | COMPLETE (Committed) | `125/125` tests (`26/26` files), lazy `documentation` chunk (`65.38 kB`), 12 sections / 21 EN+RU articles |
| `v1.2.0` | Extensible Network Knowledge Base | COMPLETE (Committed) | `129/129` tests (`27/27` files), `74` IPC channels, 44 EN+RU commands across 8 categories, SQLite CRUD + favorites + JSON v1 Export/Import |
| `v1.3.0` | Integrated PowerShell Console | COMPLETE (Committed) | `132/132` tests (`28/28` files), `81` IPC channels/events, UTF-8 streaming PowerShell/CMD + process-tree stop + risk guards + explicit UAC launch + SQLite `console_history` + KB handoff |
| `v1.4.0`–`v1.4.1` | Windows Admin Tools Hub & Localized Registry Quick-Jumps | **COMPLETE (Local Build Verified)** | `136/136` tests (`29/29` files), `87` IPC channels/events, lazy `windows-tools` chunk (`17.39 kB`), `ShellExecute` launcher, localized `Компьютер\HKEY_...` Regedit jumps + 3 live NIC cards + `"Проч."` button layout fix (`ORPHAN_COUNT=0`), `SiNETx-Setup-1.4.1-x64.exe` (`89.25 MB`) & `SiNETx-Portable-1.4.1-x64.exe` (`89.01 MB`) |

## Open issues and blockers

- Manual owner checks pending: interactive testing of `ShellExecute` launches (`perfmon /rel`, `resmon`, `wf.msc`, `ncpa.cpl`), **Open in Regedit** on curated & live NIC cards, **Read** in PowerShell Console, custom shortcut modal + Browse picker, and NSIS/Portable check.

## Execution and error log

| Date | Milestone | Action / Command | Outcome | Notes / Recovery |
| --- | --- | --- | --- | --- |
| 2026-12-07 | `v0.1.0`–`v1.0.0` | Completed Stages 0–6c and Release 1.0 GA | COMPLETE | Committed by owner. |
| 2026-12-08 | `v1.1.0`–`v1.3.0` | Completed Documentation, Network Knowledge Base & Integrated PowerShell Console | COMPLETE | Committed by owner. |
| 2026-12-08 | `v1.4.0` | Initial build of Windows Tools Hub (`42` tools) | PARTIAL | Owner reported `spawn ... perfmon.exe EACCES` uncaught exception on UAC-manifested executables because Win32 `CreateProcess` (`spawn`) cannot elevate manifests. |
| 2026-12-08 | `v1.4.0` | Upgraded `WindowsToolsEngine` to `ShellExecuteExW` (`Start-Process`) with full error handling, trimmed duplicate applets, added 15 Registry Quick-Jumps + live host NIC GUID discovery + Regedit `LastKey` jump + Read-in-Console button + custom `HKLM\`/`HKCU\` shortcut support | COMPLETE | Re-verified `typecheck`, `vitest` (`29/29`, `136/136`), `verify:bundles` (`87` channels), `renderer-check.cjs` (`ok: true`, `50/50` available, `3` live NICs, `17` registry cards, `ORPHAN_COUNT=0`), and rebuilt `v1.4.0` NSIS (`89.25 MB`) + Portable (`89.01 MB`). |
| 2026-12-08 | `v1.4.1` | Fixed Russian Windows `regedit.exe` `LastKey` root mismatch (`Computer\...` -> localized `Компьютер\...` via OS UI language + existing `LastKey`) and fixed `"Прочитать"` button overflow in `WindowsToolsView` (`"Проч."` + `flex: 1` / `flexShrink: 0`) | COMPLETE | Verified `typecheck`, `vitest` (`29/29`, `136/136`), `verify:bundles` (`87` channels), `renderer-check.cjs` (`ok: true`, `ORPHAN_COUNT=0`), and built `SiNETx-Setup-1.4.1-x64.exe` & `SiNETx-Portable-1.4.1-x64.exe`. |
