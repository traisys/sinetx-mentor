# Built-in Diagnostics Module (`src/modules/diagnostics/`)

Pluggable self-test module bundled with the Electron desktop core template.

## What it verifies

- Live host system information (`SystemInformation`) and Electron/Node/Chromium runtime metadata (`RuntimeInformation`).
- End-to-end 5-check diagnostic suite: Electron runtime, validated IPC round-trip probe, SQLite (`sql.js`) write/read, read-only PowerShell execution, and JSON report serialization/parsing.
- Native Save/Load JSON report dialogs with schema validation and isolated report viewing.

## How to disable in a downstream project

In `src/renderer/App.tsx`, remove or comment out the `{ id: 'diagnostics', ... }` entry in `navItems` (one line). The shell and remaining modules continue working without modification.
