import { useEffect, useRef } from 'react';
import { getToday } from '../utils/dates';

/**
 * Connects the main window to Electron-only features:
 * tray badge counts, desktop preferences (tray / login / global shortcut),
 * tasks coming from the global quick-add window, and tray menu commands.
 */
export default function useDesktopBridge({ tasks, settings, onQuickAdd, onCommand, onError }) {
  const api = window.electronAPI;
  const handlers = useRef({});
  handlers.current = { onQuickAdd, onCommand, onError };

  // Tray tooltip / menu counts
  useEffect(() => {
    if (!api?.updateTray) return;
    const today = getToday();
    const open = tasks.filter((t) => !t.completed);
    api.updateTray({
      today: open.filter((t) => t.date === today).length,
      overdue: open.filter((t) => t.date < today).length,
    });
  }, [api, tasks]);

  // Desktop preferences
  const { closeToTray, openAtLogin, globalShortcut } = settings;
  useEffect(() => {
    if (!api?.setDesktopPrefs) return;
    api.setDesktopPrefs({ closeToTray, openAtLogin, globalShortcut }).then((res) => {
      if (res?.error) handlers.current.onError?.(res.error);
    });
  }, [api, closeToTray, openAtLogin, globalShortcut]);

  // Events from the main process
  useEffect(() => {
    if (!api?.onQuickAdd) return undefined;
    const offQuick = api.onQuickAdd((task) => handlers.current.onQuickAdd?.(task));
    const offCmd = api.onCommand((cmd) => handlers.current.onCommand?.(cmd));
    return () => {
      offQuick?.();
      offCmd?.();
    };
  }, [api]);
}
