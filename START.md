# Starting and Continuing Development

This guide defines how to bootstrap a new desktop application from this Electron core template and how to resume an interrupted agent session.

## Scenario A — Starting a new project from this template

### Step 0 — Owner setup (before launching an autonomous agent)

1. Fill in `PROJECT_MASTER.md`: set the project name, purpose, scope, out-of-scope boundaries, functional requirements (`F01..Fnn`), UI language, and which built-in modules (`hardware`, `diagnostics`) to keep or disable.
2. Optionally update `design/DESIGN.md` with project-specific screen notes and place visual reference images (PNG/SVG) in `design/`.
3. Launch the coding agent with an instruction to execute `docs/ROADMAP.md` against `PROJECT_MASTER.md`.

### Step 1 — Agent preflight and rebranding (Phases 1–2)

1. Read `AGENTS.md`, `PROJECT_MASTER.md`, `PROGRESS.md`, `design/DESIGN.md`, `docs/EXECUTION_POLICY.md`, `docs/ROADMAP.md`, `docs/TEST_STRATEGY.md`, and `docs/ACCEPTANCE_CRITERIA.md`.
2. Verify `PROJECT_MASTER.md` is populated (if placeholders remain, stop and ask the owner).
3. Run Phase 1 environment validation and record actual host values in `docs/ENVIRONMENT_VALIDATION_REPORT.md`.
4. Install dependencies (`npm.cmd install`; run `node scripts/repair-electron.cjs` if the Electron binary is missing) and verify baseline template health (`typecheck`, `test`, `build`, `verify:bundles`).
5. Apply project branding in `package.json`, `src/shared/appConfig.ts`, and `index.html`, and configure built-in modules in `src/renderer/App.tsx`.

### Step 2 — Implementation, verification, and packaging (Phases 3–7)

1. Populate project-specific rows in `docs/ACCEPTANCE_CRITERIA.md` from `PROJECT_MASTER.md`.
2. Implement each feature as a modular slice under `src/modules/<feature>/` (with matching IPC constants in `src/shared/ipcChannels.ts`, preload bridge methods, main handlers, and tests).
3. After each phase, update `PROGRESS.md` with completed work, observed verification results, open issues, and the next concrete action.
4. Run full verification (`typecheck`, `test`, `build`, `verify:bundles`, real Electron checks, and `dist` packaging) and record actual evidence in `docs/TEST_REPORT.md`, `docs/ACCEPTANCE_CRITERIA.md`, and `docs/FINAL_RELEASE_REPORT.md`.
5. Never claim readiness on compilation alone. Explicitly list any checks requiring manual owner execution (visual review, native file dialogs, install/uninstall).

## Scenario B — Resuming an existing session

1. Read `AGENTS.md` and `PROGRESS.md` to determine the last verified phase, open blockers, and next concrete action.
2. Review `PROJECT_MASTER.md` and `docs/ROADMAP.md` for the active phase requirements.
3. Continue from the next unverified step without discarding completed work.

## Common commands (Windows PowerShell)

```powershell
# Install dependencies (use .cmd shims under RemoteSigned policy)
npm.cmd install

# Repair Electron binary if postinstall was skipped
node scripts/repair-electron.cjs

# Clear agent-shell Electron override for the current session only
$env:ELECTRON_RUN_AS_NODE=$null

# Development and verification
npm.cmd run dev              # Vite renderer dev server
npm.cmd run typecheck        # TypeScript check
npm.cmd run test             # Vitest automated suite
npm.cmd run build            # Typecheck + renderer + main + preload bundles
npm.cmd run verify:bundles   # Verify self-contained preload & IPC channel contract
npm.cmd start                # Build and launch Electron
npx.cmd electron scripts/renderer-check.cjs   # Headless real Electron UI + IPC check

# Windows packaging (NSIS installer + Portable EXE into release/)
npm.cmd run dist:dir         # Unpacked app only (release/win-unpacked/)
npm.cmd run dist             # Full NSIS installer + Portable EXE
```

Runtime logs are written to `%APPDATA%\<package-name>\logs\<logFileName>` (configured in `src/shared/appConfig.ts`).
