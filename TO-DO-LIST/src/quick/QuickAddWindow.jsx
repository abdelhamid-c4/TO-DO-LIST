import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Clock, CornerDownLeft, Flag, Repeat, Tag, Zap } from 'lucide-react';
import { describeParsed, parseQuickAdd } from '../utils/quickAdd';
import { quickAddToTask } from '../components/QuickAddBar';
import { normalizeSettings } from '../utils/storage';

const CHIP_ICONS = { date: CalendarDays, time: Clock, repeat: Repeat, priority: Flag, category: Tag };

/**
 * Tiny always-on-top window opened by the global shortcut (Ctrl+Shift+Space).
 * It parses the text and hands the task to the main window through the main process.
 */
export default function QuickAddWindow({ initialSettings }) {
  const [settings, setSettings] = useState(() => normalizeSettings(initialSettings || {}));
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const api = window.electronAPI;

  const applyTheme = (s) => {
    document.documentElement.setAttribute('data-theme', s.theme);
    document.documentElement.setAttribute('data-font', s.font);
  };

  useEffect(() => {
    applyTheme(settings);
  }, [settings]);

  // Each time the window is shown: clear, focus, and pick up the latest categories/theme.
  useEffect(() => {
    if (!api?.onQuickShown) return undefined;
    return api.onQuickShown(async () => {
      setText('');
      inputRef.current?.focus();
      const res = await api.getQuickSettings?.();
      if (res?.settings) setSettings(normalizeSettings(res.settings));
    });
  }, [api]);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') api?.quickAddClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [api]);

  const parsed = useMemo(() => parseQuickAdd(text, { categories: settings.categories }), [text, settings.categories]);
  const chips = text.trim() ? describeParsed(parsed) : [];

  const submit = (e) => {
    e.preventDefault();
    if (!parsed.title) return;
    api?.quickAddSubmit?.(quickAddToTask(parsed, settings.categories));
    setText('');
  };

  return (
    <form className="quick-window" onSubmit={submit}>
      <div className="quick-add-row">
        <Zap size={18} className="quick-add-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          className="quick-add-input quick-window-input"
          placeholder='Add a task: "Call mom tomorrow 6pm #Personal !high"'
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Quick add task"
          maxLength={300}
        />
        <span className="kbd">
          <CornerDownLeft size={11} />
        </span>
      </div>
      <div className="quick-add-preview quick-window-preview">
        {chips.length === 0 ? (
          <span className="quick-window-hint">Enter to add · Esc to close</span>
        ) : (
          chips.map((c) => {
            const Icon = CHIP_ICONS[c.kind];
            return (
              <span key={c.kind} className={`pill quick-chip chip-${c.kind}`}>
                <Icon size={11} />
                {c.label}
              </span>
            );
          })
        )}
      </div>
    </form>
  );
}
