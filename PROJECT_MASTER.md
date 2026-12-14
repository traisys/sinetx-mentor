# SiNETx Mentor — Project Master Specification

## Metadata

| Field | Value |
| --- | --- |
| Project Name | `SiNETx Mentor` |
| Full Product Name | `SiNETx Mentor — Network Analysis & AI Mentor Studio` |
| Package Slug | `sinetx-mentor` |
| Application ID | `com.bavanet.sinetx.mentor` |
| Active Milestone Version | `1.5.0` (AI Mentor Connector, Settings Integration & Floating Mentor Chat Widget) |
| Previous Verified Releases | `v0.1.0` → `v1.0.0` (GA), `v1.1.0` (Documentation), `v1.2.0` (Knowledge Base), `v1.3.0` (PowerShell Console), `v1.4.1` (Windows Tools Hub) |
| Author / Copyright | `BavaNET / AI BavaAgents` |
| UI Languages | `English` (default) and `Русский` (runtime switchable, persisted in SQLite) |

---

## 1. Active Milestone Scope — `v1.5.0` (SiNETx Mentor M1 Step 1: AI Mentor & Gemini API Connector)

Transforms the SiNETx core into **SiNETx Mentor** (isolated branding, `appId`, SQLite database `sinetx-mentor.sqlite`, and installers so it runs cleanly alongside classic SiNETx) and introduces the foundational **AI Mentor** layer:

1. **AI Mentor Backend Engine & Secure Provider Connector (`src/main/engines/ai/`):**
   - Model-agnostic provider architecture starting with full **Google Gemini API** support (multimodal Vision-ready payload support for upcoming Live Loupe in Step 2), with clean extension points for Claude and OpenAI/OpenRouter.
   - Secure API key storage in SQLite (`ai_mentor_settings`) using Electron `safeStorage` encryption when available; raw API keys are never returned to the Renderer (only `hasApiKey` + masked preview).
   - Live model discovery (`GET /v1beta/models`), connection test ping with latency reporting, multi-turn chat with active workspace page context, bilingual EN/RU network/sysadmin mentor system prompt, and per-session token usage accounting.
2. **AI Mentor Configuration in Settings (`SettingsPage.tsx`):**
   - Dedicated **AI Mentor** card inside `Settings` (⚙️) for provider selection, masked API key save/clear, live **"Load Models"** button, model selection (defaulting to cost-effective `gemini-2.5-flash-lite`), and **"Test Connection"** verification.
3. **Classic Bottom-Right Floating AI Mentor Chat Widget (`src/modules/ai-mentor/`):**
   - Persistent floating **"AI Mentor"** pill in the bottom-right corner above `StatusBar`, available across every workspace tab.
   - Expandable chat window with conversation history, New Chat reset, Settings shortcut, markdown code-block rendering with one-click **"Send to Console"** handoff to `PowerShell Console`, Copy button, and live session token counter.

---

## 2. Functional requirements (`v1.5.0`)

Carries forward `F01`–`F69` and adds `v1.5.0` requirements (`F70`–`F73`):

- **F70 — Distinct `SiNETx Mentor` Branding & Isolated Persistence:** Separate product name, `appId` (`com.bavanet.sinetx.mentor`), SQLite database (`sinetx-mentor.sqlite`), log file, and Windows installer artifact names from classic `SiNETx`.
- **F71 — Secure Main-Process AI Mentor Engine & Gemini API Connector:** Store API keys encrypted via `safeStorage` in Main Process, fetch live Gemini model lists, test connectivity, and send multi-turn chat requests (with optional image attachment support ready for Live Loupe) strictly from Main Process via native HTTPS `fetch`.
- **F72 — AI Mentor Settings Panel:** Expose provider, API key save/clear, live model discovery, model picker, and connection test inside `SettingsPage` with 100% EN/RU localization.
- **F73 — Floating AI Mentor Chat Widget & Console Handoff:** Render a bottom-right floating AI Mentor toggle and chat popup across all views, displaying formatted replies, token counters, and one-click code-block handoff into `PowerShell Console`.
