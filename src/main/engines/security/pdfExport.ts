import { BrowserWindow } from 'electron';

/**
 * Generates a real binary A4 PDF buffer from self-contained HTML using a
 * hidden, sandboxed Electron BrowserWindow (`webContents.printToPDF`).
 * Zero external PDF libraries required; network navigation & popups blocked.
 */
export async function renderHtmlToPdfBuffer(html: string): Promise<Buffer> {
  const win = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  try {
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 }
    });
    return Buffer.from(pdfBuffer);
  } finally {
    if (!win.isDestroyed()) {
      win.destroy();
    }
  }
}
