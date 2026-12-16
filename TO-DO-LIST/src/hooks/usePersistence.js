import { useEffect, useRef } from 'react';

function persistLocal(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false; // quota exceeded (e.g. a very large avatar)
  }
}

export { persistLocal };

/**
 * Saves app state to localStorage (always) and to the desktop data file (Electron),
 * debounced, with a synchronous flush when the window unloads.
 */
export default function usePersistence({ tasks, profile, settings, sessions }, onError) {
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    persistLocal('tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    persistLocal('profile', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    persistLocal('atelier_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    persistLocal('atelier_sessions', JSON.stringify(sessions));
  }, [sessions]);

  const snapshotRef = useRef(null);
  const errorShown = useRef(false);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.saveStore) return undefined;
    snapshotRef.current = { tasks, profile, settings, sessions };
    const timer = setTimeout(async () => {
      const snapshot = snapshotRef.current;
      if (!snapshot) return;
      try {
        const res = await api.saveStore(snapshot);
        if (res?.error) throw new Error(res.error);
        if (snapshotRef.current === snapshot) snapshotRef.current = null;
        errorShown.current = false;
      } catch (err) {
        console.error('Save to disk failed', err);
        if (!errorShown.current) {
          errorShown.current = true;
          onErrorRef.current?.('Could not save to disk. Changes are kept in this window for now.');
        }
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [tasks, profile, settings, sessions]);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.flushStoreSync) return undefined;
    const flush = () => {
      if (snapshotRef.current) api.flushStoreSync(snapshotRef.current);
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);
}
