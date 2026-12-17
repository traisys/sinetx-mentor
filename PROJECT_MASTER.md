# Mentorium — Project Master Specification

## Metadata

| Field | Value |
| --- | --- |
| Brand Name | `Mentorium` (future split: `Mentorium Lab` & `Mentorium Server`) |
| Desktop Application Name | `Mentorium` |
| Subtitle | `Intelligent IT Learning Studio` |
| Package Slug | `mentorium` |
| Application ID / AUMID | `com.bavanet.mentorium` |
| Active Milestone Version | `1.7.5` (Rebranding to Mentorium, Tri-Color `MENTORIUM` TitleBar Wordmark & Non-Destructive User Data Migration) |
| Previous Verified Releases | `v0.1.0` → `v1.4.1` (`SiNETx`), `v1.5.0` → `v1.7.4` (`SiNETx Mentor`) |
| Author / Copyright | `BavaNET / AI BavaAgents` |
| UI Languages | `English` (default) and `Русский` (runtime switchable, persisted in SQLite) |

---

## 1. Active Milestone Scope — `v1.7.5` (Rebranding to `Mentorium`)

Rebrands the `SiNETx Mentor` desktop application to **Mentorium** (`Intelligent IT Learning Studio`) while continuing version numbering from `v1.7.4` → `v1.7.5`, keeping the `M` application/installer icon intact, preserving all existing functionality, and migrating user data safely from `%APPDATA%\sinetx-mentor` into `%APPDATA%\mentorium`:

1. **Unified `Mentorium` Branding (`appConfig.ts`, `package.json`, `index.html`, UI, Docs):**
   - `productName: "Mentorium"`, `appId: "com.bavanet.mentorium"`, Windows `setAppUserModelId(APP_CONFIG.appId)`, database `mentorium.sqlite`, log `mentorium.log`, and installers `Mentorium-Setup-1.7.5-x64.exe` / `Mentorium-Portable-1.7.5-x64.exe`.
   - Replaces the PNG `SiNETx` wordmark in `TitleBar` with a crisp, theme-aware tri-color uppercase **`MENTOR`** (white in Dark / dark slate in Light) + **`I`** (blue) + **`UM`** (fuchsia/magenta) typographic brand logo, keeping the `M` app/installer icon unchanged.
2. **Non-Destructive User Data Migration (`src/main/dataMigration.ts`):**
   - On first launch, if `mentorium.sqlite` does not yet exist in `%APPDATA%\mentorium`, safely copies `sinetx-mentor.sqlite` (preserving all SQLite tables: AI chat history, Mentor Wiki, custom instructions, `safeStorage`-encrypted API keys, settings, network devices, console history, custom Windows tools) and any `mentor-media/` JPEG screenshots from `%APPDATA%\sinetx-mentor` without modifying or deleting the source folder or touching standalone `SiNETx` (`%APPDATA%\sinetx`).

---

## 2. Functional requirements (`v1.7.5`)

Carries forward `F01`–`F73` and adds `v1.7.5` requirements (`F74`–`F76`):

- **F74 — `Mentorium` Product Identity & Tri-Color `MENTORIUM` TitleBar Wordmark:** Centralize `Mentorium` branding, `com.bavanet.mentorium` `appId`/AUMID, `Intelligent IT Learning Studio` subtitle, and render uppercase tri-color `MENTOR` + `I` + `UM` in `TitleBar` while keeping the `M` icon.
- **F75 — Safe Non-Destructive Migration from `sinetx-mentor`:** Automatically copy `sinetx-mentor.sqlite` → `mentorium.sqlite` and `mentor-media/` into `%APPDATA%\mentorium` on first startup without overwriting existing `Mentorium` data or altering `sinetx` / `sinetx-mentor` directories.
- **F76 — Packaged `Mentorium` Windows Artifacts (`v1.7.5`):** Produce `Mentorium-Setup-1.7.5-x64.exe` and `Mentorium-Portable-1.7.5-x64.exe` stamped with the `M` icon and `Mentorium` metadata.
