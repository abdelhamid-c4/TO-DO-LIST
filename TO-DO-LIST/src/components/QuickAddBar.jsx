import React, { useMemo, useState } from 'react';
import { CalendarDays, Clock, CornerDownLeft, Flag, HelpCircle, Repeat, Tag, Zap } from 'lucide-react';
import { describeParsed, parseQuickAdd } from '../utils/quickAdd';
import { getToday } from '../utils/dates';

const CHIP_ICONS = { date: CalendarDays, time: Clock, repeat: Repeat, priority: Flag, category: Tag };

/** Turns parsed quick-add text into a task payload with sensible defaults. */
export function quickAddToTask(parsed, categories) {
  return {
    title: parsed.title,
    date: parsed.date || getToday(),
    time: parsed.time,
    priority: parsed.priority || 'medium',
    category: parsed.category || categories[0]?.name || 'Personal',
    repeat: parsed.repeat,
    description: '',
    subtasks: [],
  };
}

export default function QuickAddBar({ categories, onAdd, autoFocus = false }) {
  const [text, setText] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const parsed = useMemo(() => parseQuickAdd(text, { categories }), [text, categories]);
  const chips = text.trim() ? describeParsed(parsed) : [];

  const submit = (e) => {
    e.preventDefault();
    if (!parsed.title) return;
    onAdd(quickAddToTask(parsed, categories));
    setText('');
  };

  return (
    <form className="quick-add" onSubmit={submit}>
      <div className="quick-add-row">
        <Zap size={16} className="quick-add-icon" aria-hidden="true" />
        <input
          className="quick-add-input"
          placeholder='Quick add: "Call mom tomorrow 6pm #Personal !high"'
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Quick add task"
          autoFocus={autoFocus}
          maxLength={300}
        />
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={() => setShowHelp((v) => !v)}
          aria-label="Quick add syntax help"
          aria-expanded={showHelp}
          title="Syntax help"
        >
          <HelpCircle size={15} />
        </button>
        <button type="submit" className="btn-primary btn-sm" disabled={!parsed.title}>
          Add
          <CornerDownLeft size={13} />
        </button>
      </div>

      {chips.length > 0 && (
        <div className="quick-add-preview" aria-live="polite">
          {parsed.title && <span className="quick-add-title">“{parsed.title}”</span>}
          {chips.map((c) => {
            const Icon = CHIP_ICONS[c.kind];
            return (
              <span key={c.kind} className={`pill quick-chip chip-${c.kind}`}>
                <Icon size={11} />
                {c.label}
              </span>
            );
          })}
        </div>
      )}

      {showHelp && (
        <div className="quick-add-help">
          <div><code>today</code> <code>tomorrow</code> <code>friday</code> <code>next week</code> <code>in 3 days</code> <code>dec 20</code></div>
          <div><code>6pm</code> <code>9:30am</code> <code>18:00</code> <code>noon</code> <code>tonight</code></div>
          <div><code>daily</code> <code>every weekday</code> <code>every monday</code> <code>monthly</code></div>
          <div>
            <code>!urgent</code> <code>!high</code> <code>!low</code> (or <code>!1</code>…<code>!4</code>) ·{' '}
            {categories.slice(0, 4).map((c) => (
              <code key={c.name}>#{c.name.replace(/\s+/g, '')}</code>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
