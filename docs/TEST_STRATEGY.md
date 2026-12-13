# Test Strategy

Verification procedures for applications built on this Electron core template. This file defines *how* verification is executed; `docs/ACCEPTANCE_CRITERIA.md` defines *what* completion requires.

## Principles

- Test actual behavior, not compilation alone. A clean build or mocked unit suite does not prove the packaged Electron app works.
- Real Electron runtime and renderer verification is mandatory before claiming functional readiness.
- Record results only from commands and checks actually executed. Never invent or infer passing results.
- Investigate root causes before retrying failed commands or tests; avoid blind retry loops.

## Minimum automated test coverage (Vitest)

Maintain and expand automated tests in `tests/` to cover at minimum:
1. IPC contract parity (`tests/ipcContract.test.ts` — every preload bridge method matches a registered main-process handler using shared channel constants).
2. Local SQLite (`sql.js`) write/read, persistence across close/reopen, atomic writes (no leftover `.tmp`), and corrupt-file preservation (`.corrupt-*`).
3. Window geometry persistence and off-screen fallback validation (`tests/windowState.test.ts`).
4. Pure formatters, schema validators, and invalid-input / error-handling paths (no crashes, no false positives).
5. Unit and integration tests for every enabled built-in module and every project-specific feature module (`src/modules/<feature>/`).
6. Read-only PowerShell safety checks (no `wmic.exe`, no `-ExecutionPolicy Bypass`) whenever PowerShell queries exist.

## Verification levels

### Level 1 — Static & contract checks
- `npm.cmd run typecheck` (`tsc --noEmit`).
- `npm.cmd test` (full Vitest suite).
- `npm.cmd run build` followed by `npm.cmd run verify:bundles` (verifies self-contained preload requires only `electron` and all IPC channels match on both sides).

### Level 2 — Real Electron renderer & runtime verification
- Clear `$env:ELECTRON_RUN_AS_NODE=$null` for the session only.
- Run `npx.cmd electron scripts/renderer-check.cjs` (and `scripts/runtime-smoke.cjs` where applicable) to verify:
  - Main window boots cleanly under the production CSP with zero console errors.
  - React UI mounts and renders real dynamic data.
  - Real Main ↔ Preload ↔ Renderer IPC round trips succeed for all core and project features.
  - Application exits cleanly without leaving orphan processes.

### Level 3 — Persistence & reliability verification
- Verify selected theme (`light` / `dark` / `system`), window bounds, and project persisted state survive full close and relaunch.
- Verify single-instance lock prevents duplicate concurrent instances.
- Verify corrupt SQLite recovery preserves the damaged file as `.corrupt-*` and recovers cleanly.

### Level 4 — Production build & packaging verification
- Run `npm.cmd run dist` (or `npm.cmd run dist:dir` for intermediate checks).
- Confirm `release/win-unpacked/<ProductName>.exe`, the NSIS installer, and the Portable EXE are generated with stamped icon and matching `FileVersion` / `ProductName` metadata (`scripts/after-pack.cjs`).
- Confirm required runtime resources (such as `resources/sqljs/sql-wasm.wasm` and `sql-wasm.js`) are bundled.
- Start the unpacked executable in an isolated profile/session, verify startup in the runtime log, and terminate only the test instance afterwards.

### Level 5 — Owner-authorized installation & manual checks
- Visual review of UI layout, Light/Dark/System themes, and alignment with `design/DESIGN.md`.
- Interactive verification of native Windows file dialogs (Save/Open/Select Folder) if used.
- Standard-user installation via NSIS installer, launch and functional check of installed app, Portable EXE functional check, and clean Windows uninstallation (requires explicit owner authorization).

## Pre-release security verification checklist

Confirm every item before marking a release ready:
- [ ] `contextIsolation: true` on all `BrowserWindow` instances.
- [ ] `nodeIntegration: false` on all `BrowserWindow` instances.
- [ ] `sandbox: true` on all `BrowserWindow` instances.
- [ ] Strict Content Security Policy present in `index.html`; no remote web content loaded.
- [ ] Navigation (`will-navigate`) and popup windows (`setWindowOpenHandler`) blocked.
- [ ] Preload bundle is self-contained and imports only `electron` (`npm.cmd run verify:bundles` passes).
- [ ] All IPC arguments validated; no unrestricted `fs`, `child_process`, or shell execution exposed to the renderer.
- [ ] Any PowerShell commands are strictly read-only, bounded by timeout, and free of `wmic.exe` and `-ExecutionPolicy Bypass`.

## Status vocabulary

Record every check using exactly one status:
- `PASSED` — Executed and verified with recorded evidence.
- `PARTIAL` — Automated/code portion verified, but human visual, dialog, or manual check remains (state explicitly what remains).
- `FAILED` — Executed and failed (include error/root cause).
- `BLOCKED` — Cannot be executed due to missing authorization or external blocker (state blocker).
- `NOT TESTED` — Not yet executed.
