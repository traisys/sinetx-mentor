# Coding Agent Instructions — SiNETx

## Purpose and autonomous mode

This repository holds **SiNETx — Network Analysis Studio**, a modular Windows 10/11 desktop application built on a hardened Electron desktop core template.

When working on SiNETx:
- Read `START.md`, `PROJECT_MASTER.md`, `PROGRESS.md`, `design/DESIGN.md`, and the governing files in `docs/` before making changes.
- Work incrementally **milestone by milestone** according to `docs/ROADMAP.md` (currently active: **`v0.1.0` — Stages 0 + 1: Foundation & Live Capture Prototype**).
- Once the active milestone in `PROJECT_MASTER.md` has no unfilled `{{...}}` placeholders, execute routine engineering, implementation, automated testing, real Electron verification, and local Windows packaging autonomously.
- Stop and ask the owner only when:
  - requirements for the next milestone are not yet finalized or conflict;
  - an action requires explicit owner authorization under `docs/EXECUTION_POLICY.md` (e.g., system installation/uninstallation, `git push`, changes outside the workspace);
  - an unresolvable blocker prevents progress.
- Never invent requirements, and never claim release readiness until every mandatory acceptance criterion in `docs/ACCEPTANCE_CRITERIA.md` is verified with real evidence.

### Git commit workflow (owner-managed)

- **The owner performs all `git commit` and `git push` operations manually.**
- Never execute `git commit` or `git push`.
- At the end of every completed stage or release, always provide the owner with a concise, conventional commit message summarizing that milestone.

## Document authority

| Document | Role |
| --- | --- |
| `AGENTS.md` | Agent operating rules, architectural invariants, and verification discipline (this file) |
| `START.md` | Quick-start bootstrap checklist and session resume procedure |
| `PROJECT_MASTER.md` | Authoritative functional specification for the active SiNETx milestone |
| `PROGRESS.md` | Live phase tracker, execution log, errors, and next concrete action |
| `design/DESIGN.md` | SiNETx UI shell guidelines, Blue + Magenta tokens, bilingual EN/RU rules, and mockups |
| `docs/ROADMAP.md` | Multi-release SiNETx product roadmap (`v0.1` → `v2.x`) and active milestone phases |
| `docs/ACCEPTANCE_CRITERIA.md` | Mandatory core and feature completion criteria for the active milestone |
| `docs/TEST_STRATEGY.md` | Verification levels, automated coverage, and security checks |
| `docs/EXECUTION_POLICY.md` | Mandatory safety, filesystem, environment, and Git restrictions |
| `docs/ENVIRONMENT_VALIDATION_REPORT.md` | Phase 1 host environment and capture tooling evidence |
| `docs/TEST_REPORT.md` | Automated, runtime, and packaging verification evidence |
| `docs/FINAL_RELEASE_REPORT.md` | Final release summary and readiness statement |

If a conflict or gap is discovered between documents, record it in `PROGRESS.md`, apply the stricter safety rule in the meantime, and escalate to the owner when product scope is ambiguous.

## Stack and architecture invariants

Core stack: **Electron**, **React**, **TypeScript**, **Vite**, **Material UI**, **Node.js**, **Electron IPC**, **SQLite (`sql.js`)**, **Npcap + Dumpcap + TShark** (detected externally on Windows), **read-only PowerShell** (Windows diagnostics), **Electron Builder** (Windows x64 NSIS + Portable), and **Vitest**. Preserve `package-lock.json` and do not introduce unnecessary frameworks or dependencies (avoid adding a Python runtime during Phase I–II).

Modular directory layout (preserve template structure):
- `src/main/` — Electron main process (app lifecycle, window geometry, SQLite database, logging, IPC registration, system/PowerShell helpers).
- `src/main/engines/` — Domain backend engines (e.g., `capture/` with environment detection, adapter enumeration, `tshark`/`dumpcap` lifecycle, and Child Process Registry).
- `src/preload/` — Restricted `contextBridge` API (request/response + typed streaming push listeners with unsubscribe cleanup).
- `src/renderer/shell/` — Reusable desktop shell (`AppShell`, `TitleBar`, collapsible `Sidebar`, `StatusBar`, `Light / Dark / System` theme handling). Keep decoupled from domain business logic.
- `src/renderer/i18n/` — Bilingual **English (`en`) / Russian (`ru`)** dictionaries and React context. Every user-visible string must be localized with 100% key parity.
- `src/renderer/pages/` — Top-level views wired into `AppShell` navigation.
- `src/modules/<feature>/` — Self-contained, pluggable feature slices (e.g., `packet-analyzer/`, built-in `diagnostics/` inside `Settings`, and future modules). Place new features here rather than inflating `src/renderer/App.tsx`.
- `src/shared/` — Single source of truth for branding/config (`appConfig.ts`), IPC channel constants (`ipcChannels.ts`), shared types, Blue + Magenta theme tokens (`themeColors.ts`), and pure formatters/parsers/validators.
- `tests/` — Vitest automated test suite.
- `scripts/` — Build verification, icon generation from `design/Icon.png`, executable stamping (`after-pack.cjs`), Electron repair, and real runtime/renderer checks.

### Single-point branding

Keep application name (`SiNETx`), product name, `appId` (`com.bavanet.sinetx`), database filename (`sinetx.sqlite`), log filename (`sinetx.log`), and default window dimensions centralized in `package.json` and `src/shared/appConfig.ts`. Never scatter hardcoded application names across `src/main/`, `src/renderer/`, or `scripts/`.

### Mandatory Electron security

Preserve these security controls without exception:
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` on all renderer windows.
- Strict Content Security Policy in `index.html`; no remote web content loaded.
- Navigation attempts and `setWindowOpenHandler` popups blocked unconditionally.
- Single-instance lock enabled (`requestSingleInstanceLock`).
- Preload built as a separate self-contained bundle (`vite build --mode electron-preload`) because sandboxed preloads can `require` only `electron`. Verify with `npm.cmd run verify:bundles` and `tests/ipcContract.test.ts` whenever IPC channels change.
- Restricted, argument-validated IPC only; no arbitrary shell execution or unrestricted filesystem access exposed to the renderer.

### Windows, PowerShell & external capture tooling rules

- Launch external capture/network tools (`tshark.exe`, `dumpcap.exe`, etc.) exclusively via `child_process.spawn(resolvedExePath, validatedArgs, { shell: false, windowsHide: true })` with strictly validated arguments and track every child process in a Main-process **Child Process Registry** so all subprocesses are terminated cleanly on `Stop`, restart, window close, and `before-quit`.
- Never bundle or silently install proprietary Npcap or GPLv2 Wireshark binaries inside the SiNETx installer; detect installed binaries and report actionable guidance when missing.
- Any Windows diagnostic PowerShell script must be strictly read-only, run with `-NoProfile -NonInteractive -EncodedCommand` (UTF-8 output), and use a bounded timeout.
- Never use `wmic.exe` (deprecated/removed on Windows 11 24H2+); use `Get-CimInstance` / `Get-PnpDevice` / `Get-NetAdapter` instead.
- Never use `-ExecutionPolicy Bypass` and never request automatic administrator elevation (UAC).
- On Windows PowerShell hosts with `RemoteSigned`, invoke npm/npx via `npm.cmd` and `npx.cmd`.
- If `npm.cmd install` skips Electron's postinstall binary download, run `node scripts/repair-electron.cjs`.
- Before running Electron from an agent terminal, clear `ELECTRON_RUN_AS_NODE` for the current shell session only (`$env:ELECTRON_RUN_AS_NODE=$null`) without modifying system environment variables.
- Packaging runs without admin rights via `signAndEditExecutable: false`; `scripts/after-pack.cjs` stamps the icon and version metadata via `rcedit`.

## Design and UI

Read `design/DESIGN.md` and inspect reference assets in `design/` (`LogoDark.png`, `LogoWhite.png`, `Icon.png`, `Des7.png`) before building or modifying screens. Follow the **Blue + Magenta** SiNETx palette, support both **English** and **Русский**, keep interfaces clean and backed by real runtime data (never hardcoded demonstration values), and show only implemented modules in the `Sidebar`.

## Workflow, verification, and honesty

1. Check `PROGRESS.md` first and resume from the last verified phase in `docs/ROADMAP.md`.
2. Test actual behavior, not compilation alone. A green typecheck or unit test run does not prove the packaged Electron app works.
3. Follow `docs/TEST_STRATEGY.md`: static checks, Vitest suite, bundle contract check, real Electron renderer/runtime checks, security verification, and packaging checks.
4. Record observed results in `docs/TEST_REPORT.md` and update `docs/ACCEPTANCE_CRITERIA.md` using only the documented status vocabulary (`PASSED`, `PARTIAL`, `FAILED`, `BLOCKED`, `NOT TESTED`). Explicitly mark human-only visual, native-dialog, or system-install checks as `PARTIAL` or `BLOCKED`; never fabricate results.
5. Maintain a concise execution and error log in `PROGRESS.md` (without secrets). Analyze failures before retrying and avoid blind retry loops.

## Safety

Follow `docs/EXECUTION_POLICY.md` strictly: no destructive filesystem operations, no recursive directory deletion, no unauthorized edits outside the workspace, no Windows system configuration changes, no automatic privilege elevation, no disabling security mechanisms, no terminating unrelated processes, no transmitting local data to third-party services, and no `git commit` / `git push`. A safety violation immediately invalidates release readiness.
