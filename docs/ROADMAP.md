# Mentorium — Master Product & Implementation Roadmap

This document defines both:
1. **Product Release Roadmap (`v0.1` → `v2.x`)** — incremental module-by-module delivery where each version ends with a self-contained, tested Windows build and an owner commit.
2. **Active Milestone Execution Plan (`v0.1.0` — Stages 0 + 1)** — the detailed 7-phase engineering and verification sequence for the current release.

Functional scope for the active release is defined in `PROJECT_MASTER.md`, verification procedures in `docs/TEST_STRATEGY.md`, and completion criteria in `docs/ACCEPTANCE_CRITERIA.md`.

**Status legend:** `NOT STARTED` · `IN PROGRESS` · `COMPLETE` · `PARTIAL` · `BLOCKED`.

---

## Part 1 — SiNETx Product Release Roadmap (Module-by-Module)

| Release | Stage | Focus / Modules | Key Deliverables | Status |
| --- | --- | --- | --- | --- |
| **v0.1.0** | **Stages 0 + 1** | **Foundation & Packet Capture Prototype** | SiNETx rebranding, Blue+Magenta theme, `EN`/`RU` localization, Npcap/Dumpcap/TShark detection, relocated App Self-Test in Settings, adapter discovery, managed live packet capture, batched IPC streaming, virtualized live packet table | **COMPLETE (Local Build Verified)** |
| **v0.2.0 – v0.3.0** | **Stage 2** | **Packet Analyzer Extended (Mini-Wireshark)** | 3-pane resizable layout (`Packet List` / `Packet Details` tree / `Packet Bytes` HEX+ASCII with byte highlighting), `dumpcap` session `.pcapng` backing store + on-demand `tshark` frame dissection, display filters & search, protocol/top-talker stats, Open/Save `.pcap`/`.pcapng` verified against Wireshark | **COMPLETE (Local Build Verified)** |
| **v0.4.0** | **Stage 3** | **Live Dashboard & Network Diagnostics** | Real-time `Network Overview` dashboard (interfaces, Download/Upload Mb/s, active counts, traffic charts) + `Network Diagnostics` module (`Ping`, `Continuous Ping` with latency/loss chart, `Traceroute`, `DNS`/`Reverse DNS`, `TCP Port Check`, `IP Config`, `ARP Table`, `Routing Table`) | **COMPLETE (Local Build Verified)** |
| **v0.5.0** | **Stage 4** | **Network Scanner & Device Registry** | Subnet auto-detection, ARP/ICMP/TCP host discovery (Node/PowerShell native + optional Nmap integration), IP/MAC, offline OUI vendor lookup, Hostname, TCP port scan, SQLite device registry & scan diff (new/missing hosts) | **COMPLETE (Local Build Verified)** |
| **v0.6.0** | **Stage 5** | **Connection Monitor** | `TCPView`-style active TCP connections & UDP endpoints, TCP states, PID & Windows process mapping, filtering, new/closed connection highlighting, connection history in SQLite, top-app metrics on Dashboard | **COMPLETE (Local Build Verified)** |
| **v0.7.0** | **Stage 6a** | **Wireless Analyzer & Network Topology** | Wi-Fi scanner (SSID/BSSID, RSSI, channels, bands, security via Windows WLAN/netsh) + interactive `React Flow` Network Topology map (auto-import from Scanner registry, manual editing, subnet/VLAN groups, BavaNET layout export) | **COMPLETE (Local Build Verified)** |
| **v0.8.0** | **Stage 6b** | **HTTP & API Analyzer** | HTTP request/response extraction & inspection (methods, status codes, headers, JSON/XML, REST/GraphQL, latency, TLS metadata) + built-in API test client; optional explicit-consent local HTTPS proxy | **COMPLETE (Local Build Verified)** |
| **v0.9.0** | **Stage 6c** | **Network Security, History & Reports** | Anomaly/change alerts (unknown MACs, IP conflicts, new open ports, plaintext traffic), unified event log, historical comparison, CSV/JSON/HTML/PDF technical reports, structured incident schema for future AI datasets | **COMPLETE (Local Build Verified)** |
| **v1.0.0** | **Release 1.0** | **SiNETx Network Analysis Studio** | Full cross-module integration, performance & stress testing on BavaNET Mirror Port, security audit, user documentation, polished Windows NSIS + Portable release | **COMPLETE (Local Build Verified)** |
| **v1.1.0** | **Release 1.1** | **Built-in Interactive Documentation & Contextual Help** | Offline 2-pane EN/RU Documentation & Learning Center (12 sections, 21 articles, live search, protocol cheat sheets, copyable Wireshark filters, practical playbooks) + contextual `?` help button & top `EN/RU` toggle in TitleBar | **COMPLETE (Local Build Verified)** |
| **v1.2.0** | **Release 1.2** | **Extensible Network Knowledge Base** | Offline-first, AI/RAG-ready EN/RU Network Knowledge Base: 44 curated PowerShell/CMD/TShark commands across 8 categories, interactive `<param>` command builder, SQLite custom entries & favorites (`knowledge_entries`, `knowledge_favorites`), and `sinetx/knowledge-base` v1 JSON Export/Import | **COMPLETE (Local Build Verified)** |
| **v1.3.0** | **Release 1.3** | **Integrated PowerShell Console** | Built-in managed PowerShell/CMD console connected to Knowledge Base cards & manual command entry, streaming UTF-8 output, SQLite command history, risk guards with confirmation, and explicit one-click Administrator (UAC) launch option | **COMPLETE (Local Build Verified)** |
| **v1.4.0 – v1.4.1** | **Release 1.4** | **Windows Admin & Network Tools Hub + Registry Jumps** | Structured 47-entry bilingual Windows admin launchpad (`Win+X`, `*.msc`, `*.cpl`, `ms-settings:`, `System32`) + localized Regedit Quick-Jumps (including live host NIC GUIDs & Read-in-Console inspection), `ShellExecute` launcher, Task/Layer tree switch, pinned Favorites, SQLite Custom Shortcuts & compact RU button fit | **COMPLETE (Local Build Verified)** |
| **v1.5.0** | **Mentor M1 (Step 1)** | **SiNETx Mentor Rebrand, Gemini API Connector & Floating AI Mentor Chat** | Isolated `SiNETx Mentor` branding (`com.bavanet.sinetx.mentor`, `sinetx-mentor.sqlite`), secure Main-Process AI Mentor engine (`safeStorage`-encrypted API keys, live Gemini model discovery, connection test, multimodal-ready chat), Settings AI Mentor panel, and bottom-right floating AI Mentor chat widget with PowerShell Console handoff & token counter | **COMPLETE (Local Build Verified)** |
| **v1.6.0** | **Mentor M1 (Step 2)** | **Live Visual Loupe (Screen Region Capture → AI Mentor)** | Interactive X-Ray Loupe overlay (`capturePage` via TitleBar `🔍 Loupe` / `Ctrl+Shift+L`), click/drag region selection with quick prompt popover, Vision-specific system prompt rules, editable Custom Mentor Instructions in Settings, `Ctrl+V` clipboard screenshot paste, and rich inline Markdown rendering in chat | **COMPLETE (Local Build Verified)** |
| **v1.7.1 – v1.7.4** | **Mentor M1 Polish** | **Media Store, PS Bridge, M-Icon & AUMID Fix** | Externalized `mentor-media/` JPEG store, Wiki screenshot preview, PowerShell-to-Mentor bridge, default Russian AI reply rule, `M` app/installer icon, and Windows `AppUserModelId` taskbar grouping fix | **COMPLETE (Committed)** |
| **v1.7.5** | **Mentorium Rebrand** | **Rebrand `SiNETx Mentor` → `Mentorium` (`Intelligent IT Learning Studio`)** | Unified `Mentorium` branding (`com.bavanet.mentorium`, `mentorium.sqlite`, `Mentorium-Setup-1.7.5-x64.exe`, `Mentorium-Portable-1.7.5-x64.exe`), tri-color uppercase `MENTORIUM` TitleBar wordmark, preserved `M` icon, and safe non-destructive migration from `%APPDATA%\sinetx-mentor` | **IN PROGRESS** |
| **v1.8.0** | **Mentor M2** | **Practical PowerShell Missions, 5-Min Sprints & Skill Matrix** | Structured hands-on local PC missions, 5-minute daily sysadmin sprints, free-text answer evaluation via AI Mentor, and SQLite skill matrix | NOT STARTED |
| **v1.9.0+** | **Mentor M3–M5** | **LAN Topology Labs, `Mentorium Lab` & `Mentorium Server`** | Interactive `Network Topology` Architect/Packet-Journey modes, `.pcapng` incident labs, and split into `Mentorium Lab` (workstation) + `Mentorium Server` (Windows Server / AD) | NOT STARTED |

> **Workflow rule:** Each release starts with a focused update to `PROJECT_MASTER.md` and `docs/ACCEPTANCE_CRITERIA.md` for that milestone, ends with full verification, and concludes with a recommended Git commit message for the owner.

---

## Part 2 — Active Milestone Execution Plan (`v0.1.0` — Stages 0 + 1)

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Environment & Template Preflight | COMPLETE |
| 2 | SiNETx Rebranding, Theme Tokens, Icons & Bilingual i18n | COMPLETE |
| 3 | Capture Engine (`Npcap`/`Dumpcap`/`TShark`), Streaming IPC & SQLite Settings | COMPLETE |
| 4 | Packet Analyzer v0.1 UI & Settings/Diagnostics Integration | COMPLETE |
| 5 | Automated & Real Electron Runtime Verification | COMPLETE |
| 6 | Production Build & Windows Packaging | COMPLETE |
| 7 | Final Verification, Reports & Commit Handoff | PARTIAL (awaiting owner visual & install/portable checks) |

### Phase 1 — Environment & Template Preflight

Inspect the host machine (Windows version, architecture, Node.js, npm, Git, PowerShell, disk space, RAM, `ELECTRON_RUN_AS_NODE`, plus **Npcap service status, Wireshark/Dumpcap/TShark versions, and available network adapters**) and record actual findings in `docs/ENVIRONMENT_VALIDATION_REPORT.md`. Install dependencies (`npm.cmd install`, plus `node scripts/repair-electron.cjs` if needed) and verify the baseline template passes `typecheck`, `test`, `build`, and `verify:bundles`. **Maps to: `AC-CORE-01`, `AC-CORE-02`.**

### Phase 2 — SiNETx Rebranding, Theme Tokens, Icons & Bilingual i18n

- Apply SiNETx branding in `package.json`, `src/shared/appConfig.ts`, and `index.html`.
- Update `scripts/make-icon.cjs` to build multi-resolution `build/icon.ico` and `build/icon.png` directly from `design/Icon.png`.
- Wire `design/LogoDark.png` and `design/LogoWhite.png` into `TitleBar` and update `src/shared/themeColors.ts` + `src/renderer/theme.ts` to the **Blue + Magenta** SiNETx palette.
- Implement `src/renderer/i18n/` (`en` + `ru` dictionaries, context, `useI18n` hook) and persist language preference in SQLite.
- Relocate built-in `diagnostics` self-test into `Settings` and disable `hardware` from primary sidebar navigation.
**Maps to: `AC-CORE-03`, `AC-FEAT-01`, `AC-FEAT-02`.**

### Phase 3 — Capture Engine, Streaming IPC & Persistence

- Implement `src/main/engines/capture/`:
  - `environment.ts` — detect `Npcap` service/DLL, `dumpcap.exe`, `tshark.exe` (standard install path, `PATH`, or user-configured directory) and parse versions.
  - `adapters.ts` — enumerate capture interfaces via `tshark -D` / `dumpcap -D` enriched with Windows adapter metadata (IP/MAC/status/speed).
  - `processRegistry.ts` — centralized tracker guaranteeing termination of all spawned capture subprocesses on stop/restart/window-close/`before-quit`.
  - `captureSession.ts` — safe `spawn` (`shell: false`) of `tshark -l -T fields`, line parser, batching buffer (100–200 ms), packet/rate counters, and clean error reporting.
- Extend `src/shared/ipcChannels.ts`, `src/preload/index.ts` (including typed push-event listeners with unsubscribe cleanup), `src/main/ipc.ts`, and `src/main/database.ts` (`language`, `wiresharkPath`, `maxPacketBuffer`).
**Maps to: `AC-CORE-04`, `AC-CORE-05`, `AC-CORE-06`, `AC-FEAT-03`, `AC-FEAT-04`, `AC-FEAT-05`, `AC-FEAT-06`, `AC-FEAT-08`, `AC-FEAT-09`.**

### Phase 4 — Packet Analyzer v0.1 UI & Settings Integration

- Build `src/modules/packet-analyzer/`:
  - Adapter selector (showing friendly name, IP, link status, speed).
  - Toolbar (`Start`, `Stop`, `Restart`, `Clear`, quick filter input, auto-scroll toggle, live packet/rate/buffer badges).
  - High-performance virtualized packet table (`No.`, `Time`, `Source`, `Destination`, `Protocol`, `Length`, `Info`) with Blue/Magenta/semantic protocol pills and clear empty/error states.
- Upgrade `SettingsPage`: Appearance (`Light`/`Dark`/`System`), Language (`English`/`Русский`), Capture Engine status & path override (`Npcap`, `Dumpcap`, `TShark`), and App Self-Test Diagnostics panel.
- Update `AppShell` navigation and `StatusBar` to reflect real capture state in the active language.
**Maps to: `AC-CORE-07`, `AC-CORE-08`, `AC-FEAT-01`, `AC-FEAT-02`, `AC-FEAT-03`, `AC-FEAT-07`.**

### Phase 5 — Automated & Real Electron Runtime Verification

- Add Vitest suites for capture parsers, argument validators, process registry/batching, i18n key parity, SQLite settings persistence, and IPC contract parity (`npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run verify:bundles`).
- Run real Electron renderer and runtime checks (clearing `ELECTRON_RUN_AS_NODE` for the session only) to verify production CSP rendering, EN/RU switching, real `Npcap`/`TShark` detection, real adapter listing, live packet capture round-trip, and zero orphan capture processes on shutdown.
- Record observed evidence in `docs/TEST_REPORT.md`.
**Maps to: `AC-CORE-09`, `AC-CORE-10`, `AC-CORE-11`, `AC-CORE-12`, `AC-FEAT-01`..`AC-FEAT-09`.**

### Phase 6 — Production Build & Windows Packaging

- Build production bundles (`npm.cmd run build`), verify preload/IPC bundle contract (`npm.cmd run verify:bundles`), and build Windows x64 artifacts (`npm.cmd run dist`: unpacked app, NSIS installer, Portable EXE) with SiNETx icon and version metadata stamped via `scripts/after-pack.cjs`.
- Launch `release/win-unpacked/SiNETx.exe`, confirm clean startup and logging, and verify bundled `sql.js` WASM and logo/icon assets.
**Maps to: `AC-CORE-13`, `AC-CORE-14`, `AC-CORE-15`.**

### Phase 7 — Final Verification, Reports & Commit Handoff

- Complete the pre-release security checklist (`docs/TEST_STRATEGY.md`), verify single-instance lock and clean restart, and update `PROGRESS.md`, `docs/ACCEPTANCE_CRITERIA.md`, `docs/TEST_REPORT.md`, and `docs/FINAL_RELEASE_REPORT.md`.
- Explicitly list manual/owner-authorized checks (visual review, NSIS install/uninstall, portable test) and provide the owner with the final commit message for `v0.1.0`.
**Maps to: `AC-CORE-16`, `AC-CORE-17`, `AC-CORE-18`.**
