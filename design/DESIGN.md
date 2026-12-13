# SiNETx — Design Guidelines

## General style

Clean, high-contrast, modern Windows desktop engineering studio built with **Material UI** and the reusable `AppShell` (`src/renderer/shell/`).

Priorities:
- Technical readability and high information density without visual clutter (monospaced tabular data for IPs, ports, timestamps, byte counts).
- Functional clarity over decorative animations.
- Consistent spacing, typography, and component behavior across all modules.
- Responsive resizing across standard desktop monitors and DPI scales.

## Built-in desktop shell (`AppShell`)

- **Single resizable main window** with persisted size, position, and maximized state (validated against connected displays on startup; default/minimum dimensions configured in `src/shared/appConfig.ts`, recommended default `1200 × 780`, minimum `900 × 620`).
- **Fixed draggable `TitleBar` (38 px):** aligned with Windows `titleBarOverlay` controls (`_ □ ×`), displaying the **SiNETx wordmark logo** (`LogoDark.png` in dark mode, `LogoWhite.png` in light mode), version badge (`v0.1.0`), subtitle (`Network Analysis Studio`), and quick theme switcher.
- **Collapsible left `Sidebar`:** 228 px expanded / 56 px icon rail with hover tooltips, active left accent indicator, persisted collapsed state, `WORKSPACE` section label, and bottom-pinned `Settings` footer item. Show **only implemented modules** in navigation.
- **Fixed bottom `StatusBar`:** concise runtime & capture telemetry (capture state, adapter name, packet count, engine readiness).
- **Scoped scrolling:** scrolling lives strictly inside `<main>` (or virtualized table panes) below `TitleBar` so scrollbars never overlap window chrome.

## Brand assets & color palette (Blue + Magenta)

Visual assets live in `design/`:
- `design/LogoDark.png` — Primary wordmark for **Dark** theme (`Si` white, `NET` electric blue, `X` vibrant magenta).
- `design/LogoWhite.png` — Primary wordmark for **Light** theme (`Si` dark charcoal, `NET` electric blue, `X` vibrant magenta).
- `design/Icon.png` — Square application icon (`S` blue over `X` magenta), used by `scripts/make-icon.cjs` to generate multi-size `build/icon.ico` and `build/icon.png`.
- `design/Des7.png` — Conceptual layout reference for the shell chrome, dark surface depth, and future Dashboard cards/charts. Note: brand accents follow the **Blue + Magenta** identity from the logos rather than the draft Cyan in `Des7.png`.

### Themes and color semantics (`src/shared/themeColors.ts`)

- Support **Light**, **Dark**, and **System** (synchronized with Windows `nativeTheme`) themes without startup flash, persisted in SQLite.
- Keep `<CssBaseline enableColorScheme />` inside `<ThemeProvider>` and style custom scrollbars for both Light and Dark modes using unified tokens.
- Surface & accent tokens:
  - **Dark surfaces:** background `#0f1419`, surface/cards `#161d24`, chrome (`TitleBar` / `Sidebar` / `StatusBar`) `#121820`.
  - **Light surfaces:** background `#f4f7fb`, surface/cards `#ffffff`, chrome `#eaf0f6` / `#eef3f8`.
  - **Primary accent (Blue — matching `NET`):** `#2563eb` (light) / `#3b82f6` (dark), soft active tint for navigation and primary actions.
  - **Secondary brand accent (Magenta — matching `X`):** `#db2777` / `#ec228b` (light) / `#f43f97` (dark), used for secondary highlights, active capture pulse/accent badges, and Upload/secondary chart series.
  - **Semantic statuses:** Success green (`#15803d` / `#4ade80`), Warning amber (`#b45309` / `#fbbf24`), Error red (`#b91c1c` / `#f87171`), Neutral muted gray.

## Language and content (Bilingual EN / RU)

- **Supported UI languages:** **English (`en`, default)** and **Русский (`ru`)**, switchable live from `Settings` (and persisted in SQLite).
- Every visible label, button, tooltip, table column header, status pill, empty state, and error message must come from the centralized i18n dictionary (`src/renderer/i18n/`). Never mix English and Russian fragments inside the same screen unless referring to standard protocol names (`TCP`, `UDP`, `DNS`, `HTTP`, `TLS`, `ARP`, `ICMP`, `DHCP`, `IPv4`, `IPv6`, `MAC`) or tool names (`Npcap`, `Dumpcap`, `TShark`).
- **Real data only:** Every adapter, packet row, counter, and diagnostic status must come from actual system/runtime data; never leave hardcoded demo values in production UI.

## Module-specific UI notes (`v0.1.0`)

### Packet Analyzer (`v0.1.0` Live Capture View)
- **Top control bar:** Network adapter selector (shows friendly name + IP/link badge), `Start` (primary blue), `Stop` (magenta/error accent when active), `Restart`, `Clear`, quick filter input (`protocol / IP / text`), and `Auto-scroll` toggle.
- **Metrics strip:** Compact live status chips — Capture state (`Idle` / `Capturing`), total captured packets, packets/sec, displayed vs buffered count, and active buffer cap.
- **Main Packet List:** Full-height virtualized table with monospaced font (`Cascadia Mono`, `Consolas`, monospace) for numeric/address columns:
  - Columns: `No.`, `Time`, `Source`, `Destination`, `Protocol`, `Length`, `Info`.
  - Subtle protocol badge tinting (e.g., `TCP` blue, `UDP` indigo/slate, `DNS` teal/green, `HTTP`/`TLS` magenta, `ARP`/`ICMP` amber) readable in both Light and Dark themes.
  - Clean empty state when idle or when `Npcap`/`TShark` is missing (with one-click link to `Settings`).
- Layout structured cleanly so **Stage 2 (`v0.2–v0.3`)** can add collapsible bottom panes (`Packet Details` tree + `Packet Bytes` HEX/ASCII) without rewriting the table or toolbar.

### Settings (`v0.1.0`)
- Clean sectioned layout:
  1. **Appearance & Workspace:** Theme (`Light` / `Dark` / `System`), UI Language (`English` / `Русский`), Sidebar collapse preference.
  2. **Capture Engine:** Live detection cards for `Npcap`, `Dumpcap`, and `TShark` (status, version, resolved path), optional custom Wireshark directory setting, packet buffer limit setting, and re-check button.
  3. **Application Diagnostics & Runtime:** Relocated core self-test suite (Electron runtime, IPC round-trip, SQLite persistence, PowerShell read-only check, Capture engine health, JSON report export/import) and version/runtime info.
