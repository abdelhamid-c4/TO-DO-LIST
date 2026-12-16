import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Pomodoro-style focus timer.
 * state: null | { taskId, title, phase: 'focus' | 'break' | 'ready', total, endsAt, remaining, startedAt }
 *  - endsAt is set while running; remaining (seconds) is used while paused.
 *  - 'ready' = break finished, waiting for the user to start the next focus round.
 */
export default function useFocusTimer({ focusLength, breakLength, onFocusDone, onBreakDone }) {
  const [state, setState] = useState(null);
  const [now, setNow] = useState(Date.now());
  const cb = useRef({});
  cb.current = { onFocusDone, onBreakDone };
  const stateRef = useRef(state);
  stateRef.current = state;

  const running = Boolean(state?.endsAt);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);

  const remaining = state
    ? state.endsAt
      ? Math.max(0, Math.ceil((state.endsAt - now) / 1000))
      : state.remaining
    : 0;

  // Phase transitions
  useEffect(() => {
    if (!state?.endsAt || remaining > 0) return;
    if (state.phase === 'focus') {
      cb.current.onFocusDone?.({ taskId: state.taskId, title: state.title, minutes: Math.round(state.total / 60) });
      const total = breakLength * 60;
      setState({ ...state, phase: 'break', total, endsAt: Date.now() + total * 1000, remaining: total });
    } else if (state.phase === 'break') {
      cb.current.onBreakDone?.();
      const total = focusLength * 60;
      setState({ ...state, phase: 'ready', total, endsAt: null, remaining: total });
    }
  }, [state, remaining, focusLength, breakLength]);

  // Show the countdown in the window/taskbar title while running
  useEffect(() => {
    const base = 'Atelier // To-Do';
    if (!state || state.phase === 'ready') {
      document.title = base;
      return;
    }
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    document.title = `${mm}:${ss} ${state.phase === 'focus' ? 'Focus' : 'Break'} · ${base}`;
  }, [state, remaining]);

  const start = useCallback(
    (task) => {
      const total = focusLength * 60;
      setNow(Date.now());
      setState({
        taskId: task.id,
        title: task.title,
        phase: 'focus',
        total,
        endsAt: Date.now() + total * 1000,
        remaining: total,
        startedAt: Date.now(),
      });
    },
    [focusLength]
  );

  const pause = useCallback(() => {
    setState((s) => (s?.endsAt ? { ...s, remaining: Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000)), endsAt: null } : s));
  }, []);

  const resume = useCallback(() => {
    setNow(Date.now());
    setState((s) => {
      if (!s || s.endsAt) return s;
      if (s.phase === 'ready') {
        return { ...s, phase: 'focus', endsAt: Date.now() + s.total * 1000, startedAt: Date.now() };
      }
      return { ...s, endsAt: Date.now() + s.remaining * 1000 };
    });
  }, []);

  /** Stop: a focus round cut short still logs the whole minutes already spent. */
  const stop = useCallback(() => {
    const s = stateRef.current;
    if (s?.phase === 'focus') {
      const left = s.endsAt ? Math.max(0, (s.endsAt - Date.now()) / 1000) : s.remaining;
      const minutes = Math.floor((s.total - left) / 60);
      if (minutes >= 1) cb.current.onFocusDone?.({ taskId: s.taskId, title: s.title, minutes, partial: true });
    }
    setState(null);
  }, []);

  const skipBreak = useCallback(() => {
    setState((s) =>
      s?.phase === 'break' ? { ...s, phase: 'ready', total: focusLength * 60, endsAt: null, remaining: focusLength * 60 } : s
    );
  }, [focusLength]);

  return { focus: state, remaining, running, start, pause, resume, stop, skipBreak };
}
