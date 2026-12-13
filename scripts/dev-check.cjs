// Loads the Vite dev server in Electron and reports console errors, verifying
// that development mode still works under the production CSP.
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const url = process.env.BAVA_DEV_SERVER_URL || 'http://localhost:5173/';
const errors = [];
const warnings = [];

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1040,
    height: 760,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const all = [];
  win.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    all.push({ level, message, line, sourceId });
    if (level >= 3) errors.push(message);
    else if (level === 2) warnings.push(message);
  });

  try {
    await win.loadURL(url);
  } catch (error) {
    console.log(JSON.stringify({ loadFailed: String(error), errors, warnings }));
    app.exit(1);
    return;
  }

  await new Promise((resolve) => setTimeout(resolve, 3000));
  const text = await win.webContents
    .executeJavaScript("(() => { const el = document.querySelector('#root'); return el ? el.innerText.length : 0; })()")
    .catch(() => 0);

  const result = { url, renderedLength: text, rendered: text > 100, errors, warnings, all };
  console.log(JSON.stringify(result, null, 2));
  app.exit(result.rendered && errors.length === 0 ? 0 : 1);
});
