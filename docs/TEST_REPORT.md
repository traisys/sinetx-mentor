# Test Report — SiNETx (`1.4.1`)

Verification evidence for **SiNETx** (`1.4.1` — Localized Regedit Quick-Jump Fix + Russian Button Layout Fix). Recorded from actual executions on `2026-12-08`.

## Environment

- Date: `2026-12-08`
- OS: `Майкрософт Windows 10 Pro 10.0.19045 (Build 19045)` (x64)
- Node.js / npm: `v26.7.0` / `11.19.0`
- TypeScript / Vitest / Electron: `5.7.2` / `2.1.8` / `33.2.1` (embedded Node `20.18.1`, Chromium `130.0.6723.137`)
- Windows PowerShell: `5.1.19041.6456`
- Npcap / TShark / Dumpcap: Npcap `Running`, TShark `4.6.9`, Dumpcap `4.6.9` (`C:\Program Files\Wireshark\`)

## Level 1 — Static checks, automated tests, and bundle contract

| Check | Command | Status | Observed Result |
| --- | --- | --- | --- |
| TypeScript typecheck | `npm.cmd run typecheck` | PASSED | Exit `0`, zero diagnostics |
| Automated Vitest suite | `npm.cmd test` | PASSED | Exit `0`, `29 / 29` test files, `136 / 136` tests passed (`33.44s`), including `resolveRegeditRootName()` EN/RU/UK localized root assertions |
| Production code-split build | `npm.cmd run build` | PASSED | Exit `0`, **zero Vite warnings** — `windows-tools` lazy chunk (`17.39 kB` / `4.93 kB` gzip), `powershell-console` (`17.25 kB`), `knowledge-base` (`15.70 kB`), `documentation` (`65.38 kB`), `index` (`120.95 kB`), `vendor` (`438.89 kB`), main (`424.36 kB`), preload (`31.66 kB`) |
| Preload & IPC bundle contract | `npm.cmd run verify:bundles` | PASSED | Exit `0` — `preload requires: [electron] \| channels: 87` |
| Dependency lockfile integrity | `git diff --stat package-lock.json` | PASSED | Empty diff (`package-lock.json` untouched) |

### `v1.4.0` test coverage

| File | Tests | Scope |
| --- | --- | --- |
| `tests/windowsTools.test.ts` | 4 | Validates 47 curated EN/RU Windows tools & Registry Quick-Jumps across all 7 categories & Win+X, `normalizeRegistryKeyPath()` & `buildRegistryInspectCommand()`, live host NIC GUID discovery (`Get-NetAdapter`), strict allowlist + GUID validation, and SQLite persistence (`windows_tools_custom` including custom `HKLM\` keys, `windows_tools_favorites`, `windows_tools_usage`) |
| `tests/i18n.test.ts` | 3 | 100% EN/RU key & placeholder parity across all `v1.4.0` Windows Tools & Registry UI strings |
| `tests/ipcContract.test.ts` | 4 | Full 87-channel IPC + streaming event parity across `ipcChannels.ts`, `preload/index.ts`, and `main/ipc.ts` |
| `tests/securityAudit.test.ts` | 4 | Confirms zero forbidden patterns across `src/` including `WindowsToolsEngine` (`Start-Process` / `ShellExecute` with `shell: false` and no `-ExecutionPolicy Bypass`) |
| Remaining 25 suites | 121 | PowerShell Console, Knowledge Base, Documentation, Stress benchmarks, SQLite persistence, Packet Analyzer, Dashboard, Diagnostics, Scanner, Connections, Wireless, Topology, HTTP/API, Security & Reports |

## Level 2 — Real Electron `v1.4.0` verification (`scripts/renderer-check.cjs`)

| Check | Status | Observed Result |
| --- | --- | --- |
| Renderer under production CSP | PASSED | `rendered: true` (`renderedLength: 997`), `consoleErrors: []` |
| Windows Tools Hub & Live NIC Registry IPC + UI | PASSED | `listWindowsTools` returned `50` items (`47` built-in + `3` live host NIC registry entries, `50/50` available, `17` registry quick-jumps); favorite toggle & custom shortcut CRUD (`50 -> 51 -> 50`) passed; live Sidebar click rendered `WindowsToolsView` (`uiRendered: true`, `consoleErrors: []`) |
| PowerShell Console, Knowledge Base, Documentation, Top `EN/RU` & `?` Help | PASSED | `powershellConsole` (`runOk: true`, `streamMatched: true`, `handoffUiOk: true`), `knowledgeBase` (`44`, CRUD + UI), `documentationUi` (`hasTopLangToggle: true`, `foundHelpBtn: true`) |
| Full Regression (all prior modules + self-test + PDF + PCAP) | PASSED | All 6 self-tests, EN/RU round-trip, Dashboard, Diagnostics, Scanner, Connections (`161` sockets), Wireless (`no_adapter`), Topology, HTTP/API (`200 JSON`, `[REDACTED]`, proxy), Security (`score: 86`, native `%PDF-` `16,604 B`), Packet Analyzer (`37` live pkts + Frame #1 dissection) |
| Process cleanup (`tshark`, `dumpcap`, `ping`, `tracert`) | PASSED | `ORPHAN_COUNT=0` |

## Level 4 — Windows x64 packaging (`v1.4.1`)

| Check | Status | Observed Result |
| --- | --- | --- |
| Unpacked EXE (`SiNETx.exe`) stamped & launched | PASSED | `ProductName=SiNETx`, `ProductVersion=1.4.1`, `FileVersion=1.4.1`; launched cleanly for 5s with `--user-data-dir`, logged `Application start \| version=1.4.1 \| electron=33.2.1 \| node=20.18.1 \| packaged=true`, `ORPHAN_COUNT=0` |
| NSIS Installer (`release/`) | PASSED | `release\SiNETx-Setup-1.4.1-x64.exe` (`89.25 MB` / `93,584,475 B`) |
| Portable EXE (`release/`) | PASSED | `release\SiNETx-Portable-1.4.1-x64.exe` (`89.01 MB` / `93,336,775 B`) |

## Manual / owner-authorized checks pending

- Human interactive test of launching previously `EACCES`-affected applets (`perfmon /rel`, `resmon`, `taskmgr`, `wf.msc`, `ncpa.cpl`) via the upgraded `ShellExecute` launcher.
- Human interactive test of **Windows Registry (Quick Jumps)** — clicking **Open in Regedit** on a curated branch and on a live **`This PC NIC`** card, plus clicking **Read** to inspect values read-only in PowerShell Console.
- Human visual review & owner-authorized NSIS/Portable execution (`AC-CORE-16`, `AC-CORE-17`).
