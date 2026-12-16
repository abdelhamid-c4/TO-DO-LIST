/**
 * OS integration: system tray, global quick-add shortcut + window, start at login,
 * and "keep running in the tray" when the main window is closed.
 */
const path = require('path');
const { app, BrowserWindow, Menu, Notification, Tray, globalShortcut, nativeImage, screen } = require('electron');

const QUICK_SHORTCUT = 'CommandOrControl+Shift+Space';
const ASSETS = path.join(__dirname, '..', 'assets');

class Desktop {
  /**
   * @param {object} opts
   * @param {() => BrowserWindow|null} opts.getMainWindow
   * @param {() => void} opts.showMainWindow
   * @param {(win: BrowserWindow, hash?: string) => void} opts.loadInto  loads the UI into a window
   * @param {(contents: Electron.WebContents) => void} opts.harden
   * @param {string} opts.preload
   */
  constructor(opts) {
    this.opts = opts;
    this.prefs = { closeToTray: true, openAtLogin: false, globalShortcut: true };
    this.counts = { today: 0, overdue: 0 };
    this.tray = null;
    this.quickWindow = null;
    this.hintShown = false;
    this.quitting = false;
  }

  /* ---------------- Preferences ---------------- */

  applyPrefs(next = {}) {
    const prev = this.prefs;
    this.prefs = {
      closeToTray: typeof next.closeToTray === 'boolean' ? next.closeToTray : prev.closeToTray,
      openAtLogin: typeof next.openAtLogin === 'boolean' ? next.openAtLogin : prev.openAtLogin,
      globalShortcut: typeof next.globalShortcut === 'boolean' ? next.globalShortcut : prev.globalShortcut,
    };

    const errors = [];
    if (!this.applyShortcut()) {
      errors.push('Ctrl+Shift+Space is already used by another app, so global quick add is off.');
    }
    this.applyLoginItem();
    this.refreshTrayMenu();
    return errors.length ? { error: errors.join(' ') } : { ok: true };
  }

  applyShortcut() {
    const registered = globalShortcut.isRegistered(QUICK_SHORTCUT);
    if (!this.prefs.globalShortcut) {
      if (registered) globalShortcut.unregister(QUICK_SHORTCUT);
      return true;
    }
    if (registered) return true;
    return globalShortcut.register(QUICK_SHORTCUT, () => this.toggleQuickWindow());
  }

  applyLoginItem() {
    if (!['win32', 'darwin'].includes(process.platform)) return;
    // In development the executable is electron.exe, so the app path must be passed explicitly.
    const args = app.isPackaged ? ['--hidden'] : [app.getAppPath(), '--hidden'];
    try {
      app.setLoginItemSettings({ openAtLogin: this.prefs.openAtLogin, path: process.execPath, args });
    } catch (err) {
      console.warn('[desktop] login item failed:', err.message);
    }
  }

  /* ---------------- Tray ---------------- */

  createTray() {
    const icon = nativeImage.createFromPath(path.join(ASSETS, 'tray.png'));
    this.tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    this.tray.on('click', () => this.toggleMainWindow());
    this.tray.on('double-click', () => this.opts.showMainWindow());
    this.refreshTrayMenu();
  }

  updateCounts(counts) {
    this.counts = {
      today: Math.max(0, Number(counts?.today) || 0),
      overdue: Math.max(0, Number(counts?.overdue) || 0),
    };
    this.refreshTrayMenu();
  }

  refreshTrayMenu() {
    if (!this.tray || this.tray.isDestroyed()) return;
    const { today, overdue } = this.counts;
    const summary = `${today} due today${overdue ? ` · ${overdue} overdue` : ''}`;
    this.tray.setToolTip(`Atelier To-Do\n${summary}`);

    const send = (cmd) => {
      this.opts.showMainWindow();
      this.opts.getMainWindow()?.webContents.send('app:command', cmd);
    };

    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: summary, enabled: false },
        { type: 'separator' },
        { label: 'Open Atelier', click: () => this.opts.showMainWindow() },
        {
          label: 'Quick Add…',
          accelerator: this.prefs.globalShortcut ? QUICK_SHORTCUT : undefined,
          click: () => this.showQuickWindow(),
        },
        { label: 'New Task', click: () => send('new-task') },
        { label: 'Calendar', click: () => send('navigate:calendar') },
        { label: 'Weekly Review', click: () => send('navigate:review') },
        { type: 'separator' },
        { label: 'Quit Atelier', click: () => this.quit() },
      ])
    );
  }

  toggleMainWindow() {
    const win = this.opts.getMainWindow();
    if (win && win.isVisible() && win.isFocused()) win.hide();
    else this.opts.showMainWindow();
  }

  /* ---------------- Close to tray ---------------- */

  /** Call from the main window's 'close' event. Returns true if the close was turned into a hide. */
  interceptClose(event, win) {
    if (this.quitting || !this.prefs.closeToTray || !this.tray) return false;
    event.preventDefault();
    win.hide();
    if (!this.hintShown && Notification.isSupported()) {
      this.hintShown = true;
      new Notification({
        title: 'Atelier is still running',
        body: 'It is in the system tray so reminders keep working. Right-click the tray icon to quit.',
        silent: true,
      }).show();
    }
    return true;
  }

  quit() {
    this.quitting = true;
    app.quit();
  }

  /* ---------------- Quick add window ---------------- */

  createQuickWindow() {
    const win = new BrowserWindow({
      width: 620,
      height: 118,
      show: false,
      frame: false,
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      transparent: false,
      backgroundColor: '#161620',
      title: 'Quick Add',
      webPreferences: {
        preload: this.opts.preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win.setAlwaysOnTop(true, 'floating');
    this.opts.harden(win.webContents);
    win.on('blur', () => win.hide());
    win.on('closed', () => {
      this.quickWindow = null;
    });
    this.opts.loadInto(win, 'quick');
    this.quickWindow = win;
    return win;
  }

  showQuickWindow() {
    const win = this.quickWindow && !this.quickWindow.isDestroyed() ? this.quickWindow : this.createQuickWindow();
    // Center horizontally on the display under the cursor, a third of the way down.
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const { x, y, width, height } = display.workArea;
    const [w] = win.getSize();
    win.setPosition(Math.round(x + (width - w) / 2), Math.round(y + height * 0.28));

    const reveal = () => {
      win.show();
      win.focus();
      win.webContents.send('quick:shown');
    };
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', reveal);
    else reveal();
  }

  hideQuickWindow() {
    if (this.quickWindow && !this.quickWindow.isDestroyed()) this.quickWindow.hide();
  }

  toggleQuickWindow() {
    if (this.quickWindow?.isVisible()) this.hideQuickWindow();
    else this.showQuickWindow();
  }

  /** A task submitted from the quick window → forward to the main window, which owns the data. */
  forwardQuickTask(task) {
    this.hideQuickWindow();
    const main = this.opts.getMainWindow();
    if (!main) return { error: 'Main window is not available' };
    main.webContents.send('quick:add', task);
    if (!main.isVisible() && Notification.isSupported()) {
      new Notification({ title: 'Task added', body: String(task?.title || '').slice(0, 200), silent: true }).show();
    }
    return { ok: true };
  }

  dispose() {
    globalShortcut.unregisterAll();
    if (this.tray && !this.tray.isDestroyed()) this.tray.destroy();
  }
}

module.exports = { Desktop, QUICK_SHORTCUT };
