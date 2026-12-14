/**
 * Single source of truth for SiNETx application branding, file names and
 * default window geometry. Keep aligned with `package.json` and `index.html`.
 */
export const APP_CONFIG = {
  /** Human-readable application name shown in TitleBar, Settings and dialogs. */
  appName: 'SiNETx Mentor',
  /** Product name matching `package.json` -> `build.productName`. */
  productName: 'SiNETx Mentor',
  /** Application identifier matching `package.json` -> `build.appId`. */
  appId: 'com.bavanet.sinetx.mentor',
  /** Fallback version when running outside packaged Electron (`app.getVersion()`). */
  version: '1.7.1',
  /** Local SQLite database filename stored inside Electron's `userData` directory. */
  databaseFileName: 'sinetx-mentor.sqlite',
  /** Application log filename stored inside Electron's `logs` directory. */
  logFileName: 'sinetx-mentor.log',
  /** Schema identifier embedded in exported/imported JSON diagnostic reports. */
  reportSchema: 'sinetx/report' as const,
  /** Default filename prefix for saved JSON diagnostic reports. */
  reportFilePrefix: 'sinetx-mentor-report',
  /** LocalStorage key for persisting the collapsed Sidebar state. */
  sidebarStorageKey: 'sinetx.sidebarCollapsed',
  /** Default and minimum main-window dimensions in logical pixels. */
  window: {
    width: 1200,
    height: 780,
    minWidth: 900,
    minHeight: 620,
    titleBarHeight: 38
  },
  /** Capture buffer defaults and safe upper/lower bounds. */
  capture: {
    defaultMaxBuffer: 20000,
    minMaxBuffer: 1000,
    maxMaxBuffer: 100000,
    batchFlushMs: 150,
    batchMaxItems: 250
  }
} as const;
