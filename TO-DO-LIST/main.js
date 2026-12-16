const { app, BrowserWindow, Menu, ipcMain, dialog, Notification, shell } = require('electron');
const path = require('path');
const fsp = require('fs').promises;
const { DataStore, validateSnapshot, MAX_BYTES } = require('./electron/store');
const { loadWindowState } = require('./electron/window-state');
const { Desktop } = require('./electron/desktop');

const isMac = process.platform === 'darwin';
const devServerUrl = process.env.VITE_DEV_SERVER_URL || null;
const isDev = Boolean(devServerUrl);
const indexHtml = path.join(__dirname, 'dist', 'index.html');
const preloadPath = path.join(__dirname, 'preload.js');
const startHidden = process.argv.includes('--hidden'); // launched at login → stay in the tray

// Pin the data folder so it never moves when the installer sets a product name
// (Electron derives the folder from the app name otherwise).
// ATELIER_USER_DATA lets tests and smoke runs use a throwaway folder.
app.setPath('userData', process.env.ATELIER_USER_DATA || path.join(app.getPath('appData'), 'to-do-list'));

let mainWindow = null;
let store = null;
let desktop = null;

/* --------------------------------------------------------------------------
   Single instance: a second launch focuses the running window instead of
   starting another copy that would fight over the same data file.
   -------------------------------------------------------------------------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showMainWindow);
  app.whenReady().then(bootstrap);
}

if (process.platform === 'win32') {
  app.setAppUserModelId('com.atelier.todo'); // needed for native notifications on Windows
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow({ show: true });
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

async function bootstrap() {
  store = new DataStore(app.getPath('userData'));
  desktop = new Desktop({
    getMainWindow: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : null),
    showMainWindow,
    loadInto: loadUi,
    harden: hardenWebContents,
    preload: preloadPath,
  });

  registerIpc();

  // Apply saved desktop preferences before the UI loads (shortcut, login item, tray behavior).
  const saved = await store.peek();
  desktop.applyPrefs(saved?.settings || {});
  desktop.createTray();

  createWindow({ show: !startHidden });

  app.on('activate', showMainWindow);
}

function createWindow({ show }) {
  Menu.setApplicationMenu(null);

  const { state, track } = loadWindowState(app.getPath('userData'));

  mainWindow = new BrowserWindow({
    ...state,
    minWidth: 840,
    minHeight: 600,
    title: 'Atelier // To-Do',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#09090e',
    show: false,
    titleBarStyle: 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 18, y: 16 } }
      : { titleBarOverlay: { color: '#00000000', symbolColor: '#d4d4d8', height: 44 } }),
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
      backgroundThrottling: false, // keep reminders & the focus timer accurate while hidden in the tray
    },
  });

  track(mainWindow);

  mainWindow.once('ready-to-show', () => {
    if (!show) return;
    if (state.isMaximized) mainWindow.maximize();
    mainWindow.show();
  });

  hardenWebContents(mainWindow.webContents);

  // Recover from a crashed renderer instead of leaving a blank window.
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[main] renderer gone:', details.reason);
    if (details.reason !== 'clean-exit' && !mainWindow.isDestroyed()) {
      setTimeout(() => !mainWindow.isDestroyed() && loadUi(mainWindow), 500);
    }
  });

  // Dev conveniences (the app menu is hidden, so default accelerators are gone).
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !isDev) return;
    if (input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    } else if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
      mainWindow.webContents.reload();
      event.preventDefault();
    }
  });

  // Windows sign-out/shutdown: really close instead of hiding to the tray.
  mainWindow.on('session-end', () => {
    if (desktop) desktop.quitting = true;
  });

  // Closing hides to the tray when that preference is on.
  mainWindow.on('close', (event) => {
    desktop?.interceptClose(event, mainWindow);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    // A real close (tray mode off, or quitting) ends the app, even though the hidden quick window exists.
    if (!isMac) desktop?.quit();
  });

  loadUi(mainWindow);
}

function loadUi(win, hash) {
  if (devServerUrl) {
    win.loadURL(hash ? `${devServerUrl}#${hash}` : devServerUrl);
    return;
  }
  win.loadFile(indexHtml, hash ? { hash } : undefined).catch((err) => {
    if (hash) return; // the quick window failing must not take the app down
    dialog.showErrorBox(
      'Atelier could not start',
      `The UI bundle was not found (${err.message}).\nRun "npm run build" or "npm start" first.`
    );
    app.quit();
  });
}

/** Keep windows on our own UI; open real web links in the system browser. */
function hardenWebContents(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  contents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  contents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'notifications' || permission === 'clipboard-sanitized-write');
  });
}

function isAppUrl(url) {
  if (!url) return false;
  if (devServerUrl) return url.startsWith(new URL(devServerUrl).origin);
  try {
    const target = new URL(url);
    return (
      target.protocol === 'file:' &&
      path.normalize(decodeURIComponent(target.pathname)).endsWith(path.normalize('dist/index.html'))
    );
  } catch {
    return false;
  }
}

/* --------------------------------------------------------------------------
   IPC — every handler checks the caller is our own page and returns
   { ok, ... } / { error } instead of throwing raw errors across the bridge.
   -------------------------------------------------------------------------- */
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isAppUrl(event.senderFrame?.url)) {
      console.warn(`[ipc] rejected ${channel} from`, event.senderFrame?.url);
      return { error: 'Untrusted sender' };
    }
    try {
      return await fn(event, ...args);
    } catch (err) {
      console.error(`[ipc] ${channel} failed:`, err);
      return { error: err.message || 'Unexpected error' };
    }
  });
}

function registerIpc() {
  /* ---- data store ---- */
  handle('store:load', async () => {
    const { data, recoveredFrom } = await store.load();
    return { ok: true, data, recoveredFrom, path: store.file };
  });

  handle('store:save', async (_e, snapshot) => {
    await store.save(snapshot);
    return { ok: true };
  });

  // Synchronous final save from the renderer's beforeunload, so nothing is lost on close.
  ipcMain.on('store:flush-sync', (event, snapshot) => {
    if (!isAppUrl(event.senderFrame?.url)) {
      event.returnValue = { error: 'Untrusted sender' };
      return;
    }
    try {
      store.saveSync(snapshot);
      event.returnValue = { ok: true };
    } catch (err) {
      event.returnValue = { error: err.message };
    }
  });

  /* ---- desktop integration ---- */
  handle('app:set-prefs', (_e, prefs) => desktop.applyPrefs(prefs));

  handle('tray:update', (_e, counts) => {
    desktop.updateCounts(counts);
    return { ok: true };
  });

  handle('quick:settings', async () => {
    const saved = await store.peek();
    return { ok: true, settings: saved?.settings || null };
  });

  handle('quick:submit', (_e, task) => {
    if (!task || typeof task.title !== 'string' || !task.title.trim()) return { error: 'A task needs a title' };
    return desktop.forwardQuickTask(task);
  });

  handle('quick:close', () => {
    desktop.hideQuickWindow();
    return { ok: true };
  });

  handle('theme:update-overlay', (_e, options) => {
    if (!mainWindow || isMac || typeof mainWindow.setTitleBarOverlay !== 'function') return { ok: true };
    const color =
      typeof options?.symbolColor === 'string' && /^#[0-9a-f]{3,8}$/i.test(options.symbolColor)
        ? options.symbolColor
        : '#d4d4d8';
    mainWindow.setTitleBarOverlay({ color: '#00000000', symbolColor: color, height: 44 });
    return { ok: true };
  });

  /* ---- backups ---- */
  handle('data:export', async (_e, payload) => {
    const clean = validateSnapshot(payload);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Tasks & Profile Backup',
      defaultPath: path.join(
        app.getPath('documents'),
        `atelier-todo-backup-${new Date().toISOString().slice(0, 10)}.json`
      ),
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { canceled: true };

    const contents = JSON.stringify({ exportedAt: new Date().toISOString(), app: app.getVersion(), ...clean }, null, 2);
    await fsp.writeFile(filePath, contents, 'utf8');
    return { ok: true, filePath };
  });

  handle('data:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Tasks Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (canceled || !filePaths?.length) return { canceled: true };

    const filePath = filePaths[0];
    const { size } = await fsp.stat(filePath);
    if (size > MAX_BYTES) return { error: 'That file is too large to be an Atelier backup' };

    let parsed;
    try {
      parsed = JSON.parse(await fsp.readFile(filePath, 'utf8'));
    } catch {
      return { error: 'That file is not valid JSON' };
    }
    try {
      return { ok: true, data: validateSnapshot(parsed), filePath };
    } catch (err) {
      return { error: `Not an Atelier backup: ${err.message}` };
    }
  });

  /* ---- misc ---- */
  handle('app:notify', (_e, payload) => {
    const title = String(payload?.title || '').slice(0, 120);
    const body = String(payload?.body || '').slice(0, 400);
    if (!title || !Notification.isSupported()) return { ok: false };
    const note = new Notification({ title, body, silent: false });
    note.on('click', showMainWindow);
    note.show();
    return { ok: true };
  });

  handle('app:open-data-folder', async () => {
    const err = await shell.openPath(app.getPath('userData'));
    return err ? { error: err } : { ok: true };
  });

  handle('app:info', () => ({
    ok: true,
    version: app.getVersion(),
    dataFile: store.file,
    backupDir: store.backupDir,
  }));
}

/* --------------------------------------------------------------------------
   Shutdown: make sure any queued write reaches disk before exiting.
   -------------------------------------------------------------------------- */
let flushed = false;
app.on('before-quit', (event) => {
  if (desktop) desktop.quitting = true; // let the window actually close instead of hiding
  if (flushed || !store) return;
  event.preventDefault();
  flushed = true;
  store
    .flush()
    .catch((err) => console.error('[store] final flush failed:', err))
    .finally(() => app.quit());
});

app.on('will-quit', () => desktop?.dispose());

app.on('window-all-closed', () => {
  if (!isMac) app.quit();
});

process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandled rejection:', reason);
});
