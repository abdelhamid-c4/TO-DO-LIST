import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus, Palette, Type, ArrowRight, CheckCircle2, Circle, Timer } from 'lucide-react';
import { FONT_STYLES, THEMES } from '../utils/storage';

const PAGES = [
  ['dashboard', 'Dashboard'],
  ['tasks', 'My Tasks'],
  ['calendar', 'Calendar'],
  ['review', 'Weekly Review'],
  ['upcoming', 'Upcoming'],
  ['completed', 'Completed'],
  ['profile', 'My Profile'],
  ['settings', 'Studio Settings'],
];

export default function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onNewTask,
  onSetTheme,
  onSetFont,
  tasks,
  onToggleTask,
  onStartFocus,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [isOpen]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const commands = [
      { id: 'new', label: 'Create new task', hint: 'Action', icon: Plus, run: onNewTask },
      ...PAGES.map(([id, label]) => ({
        id: `nav-${id}`,
        label: `Go to ${label}`,
        hint: 'Page',
        icon: ArrowRight,
        run: () => onNavigate(id),
      })),
      ...THEMES.map((t) => ({
        id: `theme-${t.id}`,
        label: `Theme: ${t.name}`,
        hint: 'Style',
        icon: Palette,
        run: () => onSetTheme(t.id),
      })),
      ...FONT_STYLES.map((f) => ({
        id: `font-${f.id}`,
        label: `Font: ${f.name}`,
        hint: 'Typography',
        icon: Type,
        run: () => onSetFont(f.id),
      })),
    ];

    const toTaskAction = (task) => ({
      id: `task-${task.id}`,
      label: `${task.completed ? 'Reopen' : 'Complete'}: ${task.title}`,
      hint: task.category,
      icon: task.completed ? CheckCircle2 : Circle,
      run: () => onToggleTask(task.id),
    });

    if (!q) {
      // Show the next few open tasks as quick wins
      const open = tasks.filter((t) => !t.completed).slice(0, 4).map(toTaskAction);
      return [...commands.slice(0, 9), ...open];
    }

    const focusMode = q.startsWith('focus');
    const tq = focusMode ? q.replace(/^focus\s*(on)?\s*/, '') : q;
    const matching = tasks
      .filter(
        (t) =>
          !tq ||
          t.title.toLowerCase().includes(tq) ||
          (t.description || '').toLowerCase().includes(tq) ||
          t.category.toLowerCase().includes(tq)
      )
      .slice(0, 12);
    const matchingTasks = matching.flatMap((t) => {
      const focus = !t.completed
        ? [{ id: `focus-${t.id}`, label: `Focus on: ${t.title}`, hint: 'Timer', icon: Timer, run: () => onStartFocus(t) }]
        : [];
      return focusMode ? focus : [toTaskAction(t), ...focus];
    });

    return [
      ...commands.filter(
        (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
      ),
      ...matchingTasks,
    ];
  }, [query, tasks, onNewTask, onNavigate, onSetTheme, onSetFont, onToggleTask, onStartFocus]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!isOpen) return null;

  const runAction = (action) => {
    action.run();
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (actions.length ? (i + 1) % actions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (actions.length ? (i - 1 + actions.length) % actions.length : 0));
    } else if (e.key === 'Enter' && actions[activeIndex]) {
      e.preventDefault();
      runAction(actions[activeIndex]);
    }
  };

  return (
    <div
      className="modal-backdrop cmd-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cmd-box" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="cmd-input-wrap">
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder="Search tasks, switch font, change theme, or jump..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-listbox"
            aria-activedescendant={actions[activeIndex] ? `cmd-${actions[activeIndex].id}` : undefined}
          />
          <span className="kbd">ESC</span>
        </div>

        <div className="cmd-list" id="cmd-listbox" role="listbox" ref={listRef}>
          {actions.length === 0 ? (
            <div className="cmd-empty">No matching commands or tasks</div>
          ) : (
            actions.map((action, index) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  id={`cmd-${action.id}`}
                  data-index={index}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  tabIndex={-1}
                  className={`cmd-item ${index === activeIndex ? 'active' : ''}`}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => runAction(action)}
                >
                  <span className="cmd-item-left">
                    <Icon size={15} />
                    <span className="cmd-item-label">{action.label}</span>
                  </span>
                  <span className="kbd">{action.hint}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="cmd-footer">
          <span><span className="kbd">↑</span><span className="kbd">↓</span> navigate</span>
          <span><span className="kbd">Enter</span> select</span>
        </div>
      </div>
    </div>
  );
}
