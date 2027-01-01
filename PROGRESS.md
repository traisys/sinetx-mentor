# Development Progress Log — Mentorium

## Project state

| Field | Value |
| --- | --- |
| Project | `Mentorium` (`Mentorium — Intelligent IT Learning Studio`, previously `SiNETx Mentor`) |
| Active milestone | `v1.9.0` — 10 Deep-Dive Windows Subsystems (`Firewall`, `Boot`, `Services`, `Networking`, `Memory`, `Storage & NTFS`, `Registry`, `Security/LSASS`, `EventLog/ETW`, `Windows Update/WinSxS`) with Read-Only Live Checks & Soft Tinted UI |
| Last verified milestone | `v1.9.0` local release verified (`typecheck` 0 errors, `34/34` targeted Vitest incl. all 10 real Windows Live Checks, `verify:bundles` PASSED, stamped `Mentorium.exe` `180.23 MB` + `Mentorium-Setup-1.9.0-x64.exe` `89.80 MB` & `Mentorium-Portable-1.9.0-x64.exe` `89.45 MB`) |
| Overall status | `v1.9.0` packaged & verified — ready for owner manual commit and installation test |
| Next concrete action | Owner interactive test of `Mentorium-Setup-1.9.0-x64.exe` / `Mentorium-Portable-1.9.0-x64.exe` and manual `git commit` |

## Completed Releases

| Release | Stage | Status | Key Verification Evidence |
| --- | --- | --- | --- |
| `v0.1.0`–`v1.0.0` | Stages 0–6c & Release 1.0 GA | COMPLETE (Committed) | `122/122` tests, 68 IPC channels, all 8 workspace modules + stress & security audits |
| `v1.1.0` | Built-in Interactive Documentation & Contextual Help + Top `EN/RU` Toggle | COMPLETE (Committed) | `125/125` tests (`26/26` files), lazy `documentation` chunk (`65.38 kB`), 12 sections / 21 EN+RU articles |
| `v1.2.0` | Extensible Network Knowledge Base | COMPLETE (Committed) | `129/129` tests (`27/27` files), `74` IPC channels, 44 EN+RU commands across 8 categories, SQLite CRUD + favorites + JSON v1 Export/Import |
| `v1.3.0` | Integrated PowerShell Console | COMPLETE (Committed) | `132/132` tests (`28/28` files), `81` IPC channels/events, UTF-8 streaming PowerShell/CMD + process-tree stop + risk guards + explicit UAC launch + SQLite `console_history` + KB handoff |
| `v1.4.0`–`v1.4.1` | Windows Admin Tools Hub & Localized Registry Quick-Jumps | **COMPLETE (Local Build Verified)** | `136/136` tests (`29/29` files), `87` IPC channels/events, lazy `windows-tools` chunk (`17.39 kB`), `ShellExecute` launcher, localized `Компьютер\HKEY_...` Regedit jumps + 3 live NIC cards + `"Проч."` button layout fix (`ORPHAN_COUNT=0`), `SiNETx-Setup-1.4.1-x64.exe` (`89.25 MB`) & `SiNETx-Portable-1.4.1-x64.exe` (`89.01 MB`) |
| `v1.5.0` | SiNETx Mentor Rebrand, Gemini API Connector & Floating AI Mentor Chat | **COMPLETE (Local Build Verified)** | `141/141` tests (`30/30` files), `92` IPC channels/events, `renderer-check.cjs` (`ok: true`, `0` console errors), `safeStorage`-encrypted Gemini API key, live model loader + connection test in Settings, floating AI Mentor chat widget with PowerShell Console handoff & token counter, `SiNETx-Mentor-Setup-1.5.0-x64.exe` & `SiNETx-Mentor-Portable-1.5.0-x64.exe` |
| `v1.6.0` | Live Visual Loupe, Vision Prompt Rules, Custom Instructions & Rich Chat UI | **COMPLETE (Local Build Verified)** | `141/141` tests (`30/30` files), `93` IPC channels/events (`ai:loupe:capture`), TitleBar `🔍 Loupe` + `Ctrl+Shift+L` overlay with click/drag capture + quick prompt popover, Vision-specific anti-UI-fluff system instructions, editable Custom Mentor Instructions in Settings, `Ctrl+V` clipboard image paste, inline Markdown bold/code rendering, `SiNETx-Mentor-Setup-1.6.0-x64.exe` & `SiNETx-Mentor-Portable-1.6.0-x64.exe` |
| `v1.7.0` | AI Mentor Wiki Glossary, Auto Chat History, Adaptive Memory & JSONL Export | **COMPLETE (Local Build Verified)** | `102` IPC channels/events, lazy `ai-mentor` chunk (`14.77 kB`), 18 built-in offline networking/Windows Wiki articles + SQLite `mentor_wiki_entries` & `mentor_chat_sessions`, one-click Save-to-Wiki from chat, auto-saved chat history with Continue-in-Chat, adaptive known-topics prompt memory, JSONL/JSON dataset export, full Markdown (`###`/`---`/`**`/`code`), `SiNETx-Mentor-Setup-1.7.0-x64.exe` & `SiNETx-Mentor-Portable-1.7.0-x64.exe` |
| `v1.7.1`–`v1.7.4` | Media Store, PS Bridge, M-Icon & AUMID Fix | **COMPLETE (Committed)** | `142/142` Vitest (`30/30` files), `102` IPC channels/events, externalized `mentor-media/` JPEG store, Wiki screenshot preview, **Explain with AI Mentor** button in PowerShell Console, `M` app/installer icon, default Russian AI reply rule, Windows `AppUserModelId` fix |
| `v1.7.5` | Rebrand to `Mentorium` (`Intelligent IT Learning Studio`) & Safe Data Migration | **COMPLETE (Committed)** | `143/143` Vitest (`30/30` files), `102` IPC channels/events, `com.bavanet.mentorium` AppID/AUMID, tri-color uppercase `MENTORIUM` TitleBar wordmark (`MENTOR` + `I` + `UM`), preserved `M` icon, non-destructive migration (`sinetx-mentor.sqlite` → `mentorium.sqlite` + `mentor-media/`), `Mentorium-Setup-1.7.5-x64.exe` & `Mentorium-Portable-1.7.5-x64.exe` |
| `v1.8.0` | Stages A–E: `Studio Home`, Grouped `Live Lab` Hubs, Unified `Knowledge Hub`, `Windows Architecture Explorer` + `Network Explorer` + 4 Read-Only Live Checks & Soft Tinted UI | **COMPLETE (Committed)** | `30/30` targeted Vitest, `verify:bundles` PASSED, `Mentorium-Setup-1.8.0-x64.exe` & `Mentorium-Portable-1.8.0-x64.exe` |
| `v1.9.0` | Stages F–G: 6 New Windows Deep-Dives (`Memory`, `Storage & NTFS`, `Registry Hives`, `Security: LSASS/UAC/ACL`, `Event Logging & ETW`, `Windows Update & WinSxS`) — 10 Total Live Checks | **COMPLETE (Local Release Packaged)** | `34/34` targeted Vitest (all 10 real Windows read-only Live Checks), `verify:bundles` PASSED, stamped `Mentorium.exe` (`180.23 MB`), `Mentorium-Setup-1.9.0-x64.exe` (`89.80 MB`) & `Mentorium-Portable-1.9.0-x64.exe` (`89.45 MB`) |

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
