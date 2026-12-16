const { contextBridge, ipcRenderer } = require('electron');

/** Subscribe to a main → renderer event; returns an unsubscribe function. */
function listen(channel, callback) {
  const handler = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

// Only these calls are reachable from the page; no raw ipcRenderer is exposed.
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,

  // Persistent file store
  loadStore: () => ipcRenderer.invoke('store:load'),
  saveStore: (snapshot) => ipcRenderer.invoke('store:save', snapshot),
  flushStoreSync: (snapshot) => ipcRenderer.sendSync('store:flush-sync', snapshot),

  // Window & OS integration
  updateTitleBarOverlay: (options) => ipcRenderer.invoke('theme:update-overlay', options),
  sendNotification: (title, body) => ipcRenderer.invoke('app:notify', { title, body }),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  setDesktopPrefs: (prefs) => ipcRenderer.invoke('app:set-prefs', prefs),
  updateTray: (counts) => ipcRenderer.invoke('tray:update', counts),
  onCommand: (callback) => listen('app:command', callback),

  // Global quick add
  onQuickAdd: (callback) => listen('quick:add', callback),
  onQuickShown: (callback) => listen('quick:shown', callback),
  getQuickSettings: () => ipcRenderer.invoke('quick:settings'),
  quickAddSubmit: (task) => ipcRenderer.invoke('quick:submit', task),
  quickAddClose: () => ipcRenderer.invoke('quick:close'),

  // Backups
  exportBackup: (payload) => ipcRenderer.invoke('data:export', payload),
  importBackup: () => ipcRenderer.invoke('data:import'),
});
