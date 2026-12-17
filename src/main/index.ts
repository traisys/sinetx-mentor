import { BrowserWindow, app, dialog, nativeTheme, screen } from 'electron';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { AppDatabase } from './database';
import { migrateLegacyUserData } from './dataMigration';
import {
  TITLE_BAR_HEIGHT,
  applyWindowTheme,
  closeDatabase,
  registerIpcHandlers,
  resolveTheme,
  setDatabase,
  shutdownCapture,
  shutdownCaptureSync
} from './ipc';
import { appendLog } from './log';
import {
  DEFAULT_WINDOW_BOUNDS,
  attachWindowStateTracking,
  sanitizeWindowBounds
} from './windowState';
import { APP_CONFIG } from '../shared/appConfig';
import { THEME_COLORS } from '../shared/themeColors';
import type { ThemeName } from '../shared/types';

const isDevelopment = !app.isPackaged;

function resolveSqlWasmPath(): string | undefined {
  const candidates = [
    join(process.resourcesPath ?? '', 'sqljs', 'sql-wasm.wasm'),
    join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
  ];
  return candidates.find((candidate) => candidate.length > 0 && existsSync(candidate));
}

function resolveIconPath(): string | undefined {
  const candidates = [
    join(process.resourcesPath ?? '', 'icon.png'),
    join(app.getAppPath(), 'build', 'icon.png')
  ];
  return candidates.find((candidate) => candidate.length > 0 && existsSync(candidate));
}

function createMainWindow(database: AppDatabase, theme: ThemeName): BrowserWindow {
  nativeTheme.themeSource = theme;
  const resolvedTheme = resolveTheme(theme);
  const colors = THEME_COLORS[resolvedTheme];
  const workAreas = screen.getAllDisplays().map((display) => display.workArea);
  const bounds = sanitizeWindowBounds(database.getWindowBounds(), workAreas);

  const window = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: DEFAULT_WINDOW_BOUNDS.minWidth,
    minHeight: DEFAULT_WINDOW_BOUNDS.minHeight,
    show: false,
    backgroundColor: colors.background,
    title: APP_CONFIG.appName,
    icon: resolveIconPath(),
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: colors.titleBar,
      symbolColor: colors.foreground,
      height: TITLE_BAR_HEIGHT
    },
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  if (bounds.isMaximized) {
    window.maximize();
  }
  attachWindowStateTracking(window, database);

  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    void shutdownCapture();
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== window.webContents.getURL()) event.preventDefault();
  });

  const devServerUrl = process.env.BAVA_DEV_SERVER_URL;
  if (isDevelopment && devServerUrl) {
    const url = new URL(devServerUrl);
    url.searchParams.set('theme', resolvedTheme);
    url.searchParams.set('pref', theme);
    void window.loadURL(url.toString());
  } else {
    void window.loadFile(join(__dirname, '../../dist/index.html'), {
      query: { theme: resolvedTheme, pref: theme }
    });
  }
  return window;
}

let mainWindow: BrowserWindow | null = null;
let appDatabase: AppDatabase | null = null;

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_CONFIG.appId);
}

async function bootstrap(): Promise<void> {
  const userDataDir = app.getPath('userData');
  try {
    const migration = migrateLegacyUserData(userDataDir, APP_CONFIG.databaseFileName);
    if (migration.migratedDb || migration.copiedMediaFiles > 0) {
      appendLog(
        `Legacy userData migrated from "${migration.sourceDir ?? 'unknown'}" (db=${migration.migratedDb}, mediaFiles=${migration.copiedMediaFiles})`
      );
    }
  } catch (error) {
    appendLog(
      `Legacy userData migration warning: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  appendLog(
    `Application start | version=${app.getVersion()} | electron=${process.versions.electron} | node=${process.versions.node} | packaged=${app.isPackaged}`
  );
  const opened = await AppDatabase.open(userDataDir, resolveSqlWasmPath());
  appDatabase = opened;
  setDatabase(opened);
  const state = opened.recordLaunch();
  registerIpcHandlers(() => mainWindow);
  mainWindow = createMainWindow(opened, state.theme);
  appendLog(
    `Window created | theme=${state.theme} | language=${state.language} | launchCount=${state.launchCount}`
  );

  nativeTheme.on('updated', () => {
    if (!appDatabase || !mainWindow || mainWindow.isDestroyed()) return;
    const pref = appDatabase.getState().theme;
    if (pref === 'system') {
      applyWindowTheme(mainWindow, 'system');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && appDatabase) {
      const pref = appDatabase.getState().theme;
      mainWindow = createMainWindow(appDatabase, pref);
    }
  });
}

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    appendLog('Second instance blocked; focusing the existing window.');
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  void app
    .whenReady()
    .then(bootstrap)
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      appendLog(`FATAL startup error: ${message}`);
      dialog.showErrorBox(
        `${APP_CONFIG.appName} could not start`,
        `The application failed to initialise:\n\n${message}`
      );
      app.exit(1);
    });
}

app.on('window-all-closed', () => {
  void shutdownCapture().finally(() => {
    if (process.platform !== 'darwin') app.quit();
  });
});

app.on('before-quit', () => {
  shutdownCaptureSync();
  closeDatabase();
});
