# Execution Policy

Mandatory operational and safety boundaries for all agent and human work on projects built from this template. `AGENTS.md` translates these rules into day-to-day engineering workflow.

## Mandatory restrictions

- No destructive filesystem operations.
- No recursive directory deletion commands.
- No unauthorized modifications outside the project workspace.
- No unauthorized Windows system or registry configuration changes.
- No automatic privilege elevation (UAC prompts or admin escalation).
- No disabling of security mechanisms (Windows Defender, PowerShell execution policy, Electron sandbox/CSP/contextIsolation).
- No termination of unrelated host processes (only terminate test instances launched by the agent itself).
- No uncontrolled command retry loops (investigate the root cause before retrying).
- No access to unrelated user data outside the project or the application's own `userData` directory.

## Authorized external writes

Writes outside the project workspace are strictly limited to:
- Standard package manager / Electron / electron-builder caches.
- Temporary OS files created during builds or tests.
- The application's own `userData` / `logs` directory (`%APPDATA%\<package-name>`).
- Files explicitly chosen by the user through native Save/Export dialogs.
- Approved application installation locations during owner-authorized installation testing.

## Locked build directories

If a build or release output directory is locked by another process, write to a **new output directory** instead of attempting forced or recursive cleanup.

## Incident handling

If unexpected data loss or an unauthorized filesystem change is detected, **stop execution immediately** and report the incident to the owner before taking any further action.

## Installation and uninstallation

System installation and uninstallation checks (running the NSIS installer or uninstaller) require **explicit owner authorization** and must be performed only in a designated test environment.

## Tool, permission, and data boundaries

- Respect workspace-scoped write permissions and command/tool restrictions enforced by the host environment. Never attempt to bypass tool or sandbox limits.
- Documentation rules alone are not an OS sandbox; if host enforcement is unavailable, acknowledge that limitation and still comply strictly.
- Do not transmit local machine data to third-party services, use paid external APIs without approval, or access other people's credentials or secrets.

## Environment variables

Inspect and record relevant environment variables (such as `ELECTRON_RUN_AS_NODE`) during preflight, but **never modify user or machine system environment variables**. Clear `ELECTRON_RUN_AS_NODE` only within the current terminal session when launching Electron (`$env:ELECTRON_RUN_AS_NODE=$null`). If a required tool is missing, report it rather than modifying system configuration.

## Git and build artifacts

- Never commit generated dependencies, caches, temporary verification outputs, or binary packaging artifacts (`node_modules/`, `dist/`, `dist-electron/`, `build/`, `release/`, logs).
- Never run `git commit`, `git push`, or alter global Git configuration; the owner performs all commits and pushes manually (the agent provides a suggested commit message at the end of every stage/release).

## Autonomous execution boundaries

- Once `PROJECT_MASTER.md` contains a finalized specification (no unfilled placeholders) and the owner initiates development, the agent may proceed autonomously through `docs/ROADMAP.md` (preflight, implementation, local automated tests, real Electron runtime checks, local build, and local packaging into `release/`).
- Pause and request owner input when:
  - `PROJECT_MASTER.md` is unpopulated or contains conflicting requirements;
  - an external/system action requires approval (installing/uninstalling the app, pushing to a remote repository, modifying files outside the workspace);
  - a real blocker prevents further verified progress.
