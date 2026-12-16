import { useCallback, useEffect, useRef, useState } from 'react';

/** Small toast queue: at most 3 visible, longer lifetime when there is an Undo action. */
export default function useToasts() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const dismissToast = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message, undoAction = null) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-2), { id, message, undoAction }]);
      timers.current.set(id, setTimeout(() => dismissToast(id), undoAction ? 6000 : 3600));
    },
    [dismissToast]
  );

  return { toasts, pushToast, dismissToast };
}
