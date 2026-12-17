# Mentorium — Intelligent IT Learning Studio (`v1.7.5`)

**Mentorium** *(previously `SiNETx Mentor`, evolved from the `SiNETx` network analysis core)* is a modular Windows 10/11 (x64) desktop application for live packet capture, protocol dissection, LAN discovery, connection tracking, Wi-Fi inspection, interactive topology mapping, HTTP/API analysis, security auditing, PowerShell administration, and **interactive AI-assisted sysadmin mentoring** with Live Visual Loupe and an offline-first Wiki glossary. Built on hardened **Electron 33, React 18, TypeScript, Vite, Material UI, and SQLite (`sql.js`)**.

Developed and verified on the **BavaNET** laboratory infrastructure by **BavaNET / AI BavaAgents**.

## Included Workspace Modules (`v1.0.0`)

| Module | Key Capabilities |
| --- | --- |
| **Dashboard (Network Overview)** | Live Download/Upload throughput chart, active interfaces, TCP connection totals, ARP neighbors, Top Network Applications, live Security Posture score, and one-click module navigation |
| **Packet Analyzer (Mini-Wireshark)** | `dumpcap` + `tshark` live capture, 3-pane resizable UI (`Packet List` / `Packet Details` PDML tree / `Packet Bytes` HEX+ASCII with synchronized byte highlighting), Wireshark `-Y` display filters, protocol & top-talker statistics, Open/Save `.pcap` & `.pcapng` |
| **Network Scanner & Device Registry** | Local subnet auto-detection, cancellable ARP/ICMP/TCP host discovery, offline MAC OUI vendor lookup, optional TCP port scan, persistent SQLite `network_devices` & `scan_history`, `New` / `Online` / `Missing` diff |
| **Connection Monitor** | `TCPView`-style live TCP/UDP sockets mapped to Windows PIDs & process names, `New` connection highlighting, per-application summary, and SQLite external connection history |
| **Wireless Analyzer** | English & Russian Windows `netsh wlan` parser for active Wi-Fi adapters and nearby BSSIDs, RSSI (dBm), 2.4/5/6 GHz bands, security classification, OUI vendor lookup, and 2.4/5 GHz channel occupancy charts |
| **Network Topology** | Pure React + SVG interactive LAN map with pan/zoom/drag, subnet hulls, VLAN tags, one-click auto-import from Scanner + local interfaces/gateway, `By Subnet` / `Radial` / `Grid` auto-layouts, SQLite persistence, and **SVG / JSON** export |
| **HTTP & API Analyzer** | REST & GraphQL API test client with DNS/TCP/TLS/TTFB/Total latency breakdown and TLS certificate inspector, SQLite history with automatic secret header redaction (`[REDACTED]`), PCAP HTTP/TLS SNI extractor via `tshark`, and explicit-consent loopback proxy (`127.0.0.1` only) |
| **Security, History & Reports** | Cross-module anomaly audit (IP conflicts, ARP spoofing signals, unclassified devices, risky open/listening ports, plaintext HTTP), 0–100 Security Score, unified SQLite `security_events` log, historical scan diff, and **PDF (A4) / HTML / CSV / JSON / AI Incident Dataset** export |
| **Network Diagnostics** | Streaming Ping & Continuous Ping with latency sparkline, Traceroute, Forward & Reverse PTR DNS lookup, TCP Port Check, IP Config, ARP Table, and Routing Table (OEM CP866-safe) |
| **Settings** | `Light / Dark / System` themes (Blue + Magenta Mentorium identity), `English / Русский` bilingual switcher, AI Mentor Gemini API connector & custom instructions, Npcap/TShark/Dumpcap status & custom path, packet ring buffer limit, and 6-check Application Self-Test |

## Security & Architecture Highlights

- **Hardened Electron sandbox:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP (`default-src 'self'`, `object-src 'none'`), blocked navigation & popups, single-instance lock.
- **Self-contained preload bridge:** Verified by `npm.cmd run verify:bundles` (`preload requires: [electron]`, `68` strictly validated IPC channels).
- **Safe subprocess management:** External tools (`dumpcap.exe`, `tshark.exe`, `ping.exe`, `tracert.exe`, `netstat.exe`, `tasklist.exe`, `netsh.exe`) are invoked exclusively via `spawn`/`execFile` with `shell: false`, `windowsHide: true`, validated arguments, and guaranteed cleanup on `Stop` and app exit.
- **No silent bundling or OS tampering:** Mentorium detects installed Npcap & Wireshark CLI tools rather than silently installing drivers or root CAs, never modifies Windows proxy settings, and never requests automatic UAC elevation.
- **Atomic SQLite persistence & safe migration:** Single local `mentorium.sqlite` inside Electron `userData` (`%APPDATA%\mentorium`) rewritten atomically via `.tmp` → rename with automatic `.corrupt-*` fallback, plus automatic non-destructive migration from `%APPDATA%\sinetx-mentor` (`sinetx-mentor.sqlite` + `mentor-media/`).

## Prerequisites (for live packet capture)

- **Windows 10 / 11 (x64)**
- Optional (required only for live Packet Analyzer capture & PCAP dissection):
  - **Npcap** (recommended: standard-user capture access enabled during Npcap setup).
  - **Wireshark CLI tools** (`dumpcap.exe` and `tshark.exe`, auto-detected in `C:\Program Files\Wireshark\` or configurable in `Settings`).

## Common Commands (Windows PowerShell)

```powershell
npm.cmd install             # Install dependencies
npm.cmd run dev             # Renderer dev server
npm.cmd run typecheck       # TypeScript static check
npm.cmd test                # Run full Vitest suite (unit, integration, stress & security audit)
npm.cmd run build           # Typecheck + code-split renderer + main + preload bundles
npm.cmd run verify:bundles  # Verify preload sandbox & 68 IPC channels
npm.cmd start               # Build and launch Electron
npm.cmd run dist:dir        # Build unpacked Windows app (release/win-unpacked/Mentorium.exe)
npm.cmd run dist            # Build Windows x64 NSIS Installer + Portable EXE (release/)
```

- On hosts with PowerShell `RemoteSigned`, always invoke `npm.cmd` and `npx.cmd`.
- If `npm.cmd install` skips Electron's binary download, run `node scripts/repair-electron.cjs`.
- Before launching Electron from an IDE/agent shell, clear `ELECTRON_RUN_AS_NODE` for the session (`$env:ELECTRON_RUN_AS_NODE=$null`).

## Documentation Map

- [Operator User Guide](docs/USER_GUIDE.md) — module-by-module workflow handbook
- [Project Master Specification](PROJECT_MASTER.md) — authoritative `v1.0.0` specification
- [Product Roadmap](docs/ROADMAP.md) — release history (`v0.1.0` → `v1.0.0`) and future Stage 7 AI roadmap
- [Test Report](docs/TEST_REPORT.md) & [Final Release Report](docs/FINAL_RELEASE_REPORT.md) — verified test, stress, security, and packaging evidence
- [Design Guidelines](design/DESIGN.md) — Blue + Magenta palette, branding assets, and bilingual i18n rules
