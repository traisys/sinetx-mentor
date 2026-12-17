# Mentorium (evolved from SiNETx) — Operator User Guide

This concise handbook covers practical day-to-day workflows in **Mentorium — Intelligent IT Learning Studio** for Windows 10/11 network engineers, sysadmins, and learners.

---

## 1. First Launch & Capture Tooling Setup

1. Launch **Mentorium** (installed via `Mentorium-Setup-1.7.5-x64.exe` or run directly via `Mentorium-Portable-1.7.5-x64.exe`).
2. Open **Settings** (bottom of the left sidebar):
   - Choose **Color Theme** (`Light`, `Dark`, or `System`) and **Interface Language** (`English` or `Русский`). Both persist automatically in local SQLite.
   - Check the **Capture Engine (Npcap / Wireshark)** card. If `Npcap`, `TShark`, and `Dumpcap` are green (`Ready`), live packet capture is available without administrator prompts. If Wireshark is installed in a non-default directory, enter the folder path and click **Save Path**.
   - Click **Run Self-Test** to verify Electron, IPC, SQLite, read-only PowerShell, JSON, and Capture Engine health.

---

## 2. Live Traffic Overview (`Dashboard`)

- Displays real-time **Active Interfaces**, **Download / Upload** throughput (Mb/s + live chart), **TCP Connections**, **LAN ARP Neighbors**, **Top Network Applications**, and your latest **Security Posture** score.
- Toggle **Live polling** off when you want to freeze metrics for inspection.

---

## 3. Packet Capture & Dissection (`Packet Analyzer`)

1. Select a network adapter from the top dropdown (prefer adapters marked `Up`) and click **Start**.
2. Packets stream into a virtualized ring buffer (configurable in `Settings`, default `20,000` frames) while `dumpcap` records full packets to a temporary session `.pcapng`.
3. Click any packet row to open **Packet Details** (expandable protocol layer tree) and **Packet Bytes** (HEX + ASCII). Clicking any field in the protocol tree highlights its exact byte range in the HEX pane.
4. Use the **Wireshark display filter** bar (`tcp.port == 443`, `dns`, `http || tls`, `arp`) or quick protocol pills to narrow the packet list.
5. Toggle **Statistics** to inspect protocol distribution and top talkers.
6. Use **Save PCAP** to export `.pcapng` or legacy `.pcap` (verified compatible with Wireshark), or **Open PCAP** to inspect existing capture files offline.

---

## 4. LAN Discovery & Inventory (`Network Scanner`)

1. Pick an auto-detected local subnet (e.g. `192.168.0.0/24`) or enter a custom CIDR / range (`192.168.0.1-50`).
2. Choose a **TCP port scan** profile (`Host discovery only`, `Quick`, or `Extended`) and click **Scan Network**.
3. Results enrich each IP with MAC address, offline **OUI vendor**, reverse hostname, RTT, open ports, and change badges (`New`, `Online`, `Missing`).
4. Switch to **Device Registry** to assign custom names, device categories (`Router`, `Switch`, `Server`, `Workstation`, etc.), and notes — persisted across restarts in `sinetx.sqlite`.

---

## 5. Process & Socket Monitoring (`Connections`)

- **Active Connections:** Real-time `TCPView`-style list of TCP and UDP sockets mapped to Windows processes and PIDs, with `New` badges for newly opened sockets. Click any process chip to filter by that process.
- **By Application:** Aggregated socket counts (`Established`, `Listening`, `UDP`, `Remote Hosts`) per Windows executable. Click any row to jump to its active sockets.
- **Connection History:** External established TCP connections logged locally in SQLite with hit counters and one-click **Clear History**.

---

## 6. Wireless Analysis (`Wireless`)

- Click **Scan Wi-Fi** to inspect active wireless adapters and nearby BSSIDs (SSID, hidden networks, RSSI dBm, 2.4/5/6 GHz band, channel, radio type, security level, OUI vendor) plus 2.4 GHz and 5 GHz **Channel Occupancy** bar charts.
- On Ethernet-only desktops without a Wi-Fi card, SiNETx reports `No Wi-Fi adapter detected` rather than displaying simulated data.

---

## 7. Interactive LAN Diagramming (`Topology`)

1. Click **Auto-Import from Scanner** to build a topology automatically from your SQLite device registry, local PC interfaces, and detected default gateway.
2. Drag nodes to rearrange, scroll to zoom, drag the empty background to pan, or pick a layout preset (**By Subnet**, **Radial**, **Grid**).
3. Click any node or link to inspect/edit metadata (including **Subnet Group**, **VLAN Tag**, and link types `Uplink`/`Ethernet`/`Wi-Fi`/`Fiber`/`VPN`), or add manual nodes and links.
4. Click **Export SVG** for clean vector diagrams or **Export JSON** for structured topology backups.

---

## 8. HTTP & API Inspection (`HTTP & API`)

- **API Client:** Send REST or GraphQL (`GraphQL mode` toggle) requests over `http://` or `https://`. Inspect formatted JSON/XML response bodies, response headers, granular latency (`DNS`, `TCP`, `TLS`, `TTFB`, `Total`), and full HTTPS certificate details. Sensitive request headers (`Authorization`, `Cookie`, `X-Api-Key`) are automatically replaced with `[REDACTED]` before saving to SQLite history.
- **Captured HTTP / TLS:** Click **Analyze Active Capture** to extract plaintext HTTP exchanges and TLS SNI handshakes from the currently captured or opened PCAP file.
- **Local Proxy (Opt-In):** Stopped by default and bound strictly to `127.0.0.1`. Start on your chosen port and point a test client manually (e.g. `curl -x http://127.0.0.1:8888 http://example.com`). SiNETx never alters Windows system proxy settings or certificate stores.

---

## 9. Security Audits, History Diff & Technical Reports (`Security & Reports`)

1. Click **Run Security Audit** to analyze live ARP tables, Scanner devices, open/listening ports, and HTTP traffic for IP conflicts, ARP spoofing signals, unclassified hosts, sensitive ports, and plaintext HTTP.
2. Track findings in **Security Events** (`Acknowledge` / `Resolve` / `Reopen`) and watch your 0–100 **Security Score** update in real time.
3. Open **Scan History Diff** to compare any two historical scans (`Baseline` vs `Target`) and review added, missing, or modified hosts.
4. Open **Technical Reports & AI Dataset** to export:
   - **PDF (A4)** — print-ready technical report rendered locally via sandboxed Chromium `printToPDF`,
   - **HTML Report** — standalone browser-viewable report,
   - **CSV** — UTF-8 BOM event log for Excel/SIEM,
   - **JSON Report** — full structured `sinetx/technical-report` v1 snapshot,
   - **AI Incident Dataset (JSON)** — redacted `sinetx/incident-dataset` v1 schema prepared for local AI / RAG workflows.

---

## 10. Local Data Location

All local state (`sinetx.sqlite`) and diagnostic logs (`logs/sinetx.log`) are stored strictly inside your Windows user profile (`%APPDATA%\sinetx\`). SiNETx transmits zero telemetry to third-party servers.
