# Acceptance Criteria — SiNETx (`1.4.1`)

Defines completion for **SiNETx — Network Analysis Studio** (`1.4.1` — Windows Admin Tools Hub, Localized Regedit Quick-Jumps & RU Button Fit Fix).

**Status vocabulary:** `PASSED`, `PARTIAL`, `FAILED`, `BLOCKED`, `NOT TESTED`.

## Core baseline criteria (mandatory)

| ID | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| AC-CORE-01..06 | Environment, `package-lock.json` preserved, SiNETx `1.4.1` branding, Electron security invariants, full IPC parity, SQLite persistence | PASSED | `git diff --stat package-lock.json` empty; `verify:bundles` (`preload requires: [electron] \| channels: 87`); `tests/securityAudit.test.ts`, `tests/ipcContract.test.ts`, `tests/database.test.ts`, `tests/windowsTools.test.ts` all passed |
| AC-CORE-07..12 | Production CSP render (`consoleErrors: []`), themes, `typecheck`, full Vitest suite, real Electron verification, zero orphan processes | PASSED | `typecheck` exit `0`; Vitest `29/29` (`136/136`); `renderer-check.cjs` `ok: true`, `consoleErrors: []`, `ORPHAN_COUNT=0` |
| AC-CORE-13..15 | Production code-split build (zero warnings), `verify:bundles`, stamped unpacked `SiNETx.exe` (`1.4.1`), NSIS Installer, Portable EXE | PASSED | Zero Vite warnings (`windows-tools` chunk `17.39 kB`); `release/win-unpacked/SiNETx.exe` (`1.4.1`, launched 5s cleanly, `version=1.4.1 \| packaged=true`, `ORPHAN_COUNT=0`); NSIS `89.25 MB` & Portable `89.01 MB` built |
| AC-CORE-16..18 | Owner-authorized NSIS install/uninstall & Portable EXE check (`BLOCKED`) + complete reports | PARTIAL | Reports completed (`docs/TEST_REPORT.md`, `docs/FINAL_RELEASE_REPORT.md`, `PROGRESS.md`); owner-authorized NSIS/Portable execution, visual check & interactive OS launches remain `BLOCKED` / pending owner |

## Feature criteria (`v1.4.0`, mapped to `F66..F69`)

| ID | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| AC-FEAT-66 | **F66:** Built-in 47-entry bilingual EN/RU Windows Tools & Registry catalog + live host NIC GUID discovery and real `System32` availability detection | PASSED | `tests/windowsTools.test.ts` verified all 47 built-in entries, all 7 categories, Win+X, Registry jumps & real NIC GUID discovery; Electron `renderer-check.cjs` confirmed `initialCount: 50`, `availableCount: 50`, `dynamicNicCount: 3`, `registryCount: 17` |
| AC-FEAT-67 | **F67:** Allowlisted ShellExecute (`Start-Process`) launcher eliminates `EACCES` on UAC-manifested executables, supports Regedit `LastKey` jump, and never uses `-ExecutionPolicy Bypass` or `shell: true` | PARTIAL | `tests/windowsTools.test.ts` verified allowlist & GUID validation; `tests/securityAudit.test.ts` verified zero forbidden patterns; interactive launching of Windows applets, `perfmon /rel`, and `regedit -m` jumps remains manual |
| AC-FEAT-68 | **F68:** SQLite persists custom shortcuts (including custom `HKLM\`/`HKCU\` registry bookmarks), favorites, and launch counts across reopen | PASSED | Verified in `tests/windowsTools.test.ts` across SQLite reopen + live Electron `renderer-check.cjs` (`favToggledTrue: true`, `afterAddCount: 51`, `deletedOk: true`) |
| AC-FEAT-69 | **F69:** Lazy-loaded `WindowsToolsView` placed after `Network Diagnostics` with Task/Layer tree switch, Read-in-Console registry handoff, Add/Edit Shortcut dialog, and 100% EN/RU parity | PARTIAL | `tests/i18n.test.ts` (100% EN/RU key parity), lazy `windows-tools` chunk (`17.35 kB`), live Electron Sidebar click rendered `WindowsToolsView` (`uiRendered: true`, `consoleErrors: []`); human visual review & native Browse dialog remain manual |
