// Lumen Reader for Windows — an Electron shell around the same local-first web app.
// The renderer is served from a random loopback port by the app's own zero-dependency server,
// so OPDS downloads and dictionary lookups get the same same-origin proxy as the web version.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const isDev = !app.isPackaged;
let mainWindow = null;
let localServer = null;
let appUrl = '';

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

async function startLocalServer() {
  const mod = await import(pathToFileURL(path.join(__dirname, 'server.mjs')).href);
  const server = mod.createLumenServer({
    distDir: path.join(__dirname, 'renderer'),
    host: '127.0.0.1',
    port: 0,
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 860,
    minHeight: 620,
    backgroundColor: '#f2ede2',
    title: 'Lumen Reader',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });

  // All external links open in the user's default browser, never inside the app window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    }
  });
  // Allow DevTools only during development (F12 / Ctrl+Shift+I).
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (!isDev) return;
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  void mainWindow.loadURL(appUrl);
}

app.whenReady().then(async () => {
  app.setAppUserModelId('id.lumen.reader.desktop');
  Menu.setApplicationMenu(null);
  try {
    localServer = await startLocalServer();
    appUrl = `http://127.0.0.1:${localServer.address().port}/`;
    createWindow();
  } catch (error) {
    console.error('Gagal memulai Lumen Reader:', error);
    app.quit();
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && appUrl) createWindow();
  });
});

app.on('before-quit', () => {
  if (localServer) {
    try { localServer.close(); } catch { /* already closed */ }
    localServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
