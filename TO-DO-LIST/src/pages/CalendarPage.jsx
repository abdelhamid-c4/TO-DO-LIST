import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import TaskCard from '../components/TaskCard';
import { addDays, formatTime, fromDateKey, getToday, startOfWeek, toDateKey } from '../utils/dates';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_CHIPS = 3;

export default function CalendarPage({ tasks, categories, onReschedule, onNewTaskOn }) {
  const today = getToday();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(today);
  const [dragId, setDragId] = useState(null);
  const [overDay, setOverDay] = useState(null);

  const colorOf = (name) => categories.find((c) => c.name === name)?.color || 'var(--accent-primary)';

  const byDate = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      if (!map.has(t.date)) map.set(t.date, []);
      map.get(t.date).push(t);
    });
    map.forEach((list) =>
      list.sort((a, b) => Number(a.completed) - Number(b.completed) || (a.time || '99').localeCompare(b.time || '99'))
    );
    return map;
  }, [tasks]);

  // 6 rows × 7 days, Monday first
  const gridStart = startOfWeek(toDateKey(cursor));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const month = cursor.getMonth();

  const shiftMonth = (delta) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  const goToday = () => {
    const d = new Date();
    setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedDay(today);
  };

  const selectedTasks = byDate.get(selectedDay) || [];
  const selectedLabel = fromDateKey(selectedDay).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="page-enter">
      <div className="calendar-head">
        <h2 className="calendar-title">
          {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="toolbar">
          <button type="button" className="btn-secondary btn-sm" onClick={goToday}>
            Today
          </button>
          <button type="button" className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={17} />
          </button>
          <button type="button" className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <p className="hint-line">Drag a task onto another day to reschedule it. Double-click a day to add a task.</p>

      <div className="calendar" role="grid" aria-label="Month calendar">
        {WEEKDAY_LABELS.map((d) => (
          <div key={d} className="calendar-weekday" role="columnheader">
            {d}
          </div>
        ))}

        {days.map((key) => {
          const list = byDate.get(key) || [];
          const d = fromDateKey(key);
          const classes = [
            'calendar-day',
            d.getMonth() !== month && 'is-outside',
            key === today && 'is-today',
            key === selectedDay && 'is-selected',
            key === overDay && 'is-drop-target',
            key < today && 'is-past',
          ]
            .filter(Boolean)
            .join(' ');
          const openCount = list.filter((t) => !t.completed).length;

          return (
            <div
              key={key}
              className={classes}
              role="gridcell"
              tabIndex={0}
              aria-selected={key === selectedDay}
              aria-label={`${d.toDateString()}, ${list.length} tasks`}
              onClick={() => setSelectedDay(key)}
              onDoubleClick={() => onNewTaskOn(key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setSelectedDay(key);
              }}
              onDragOver={(e) => {
                if (dragId == null) return;
                e.preventDefault();
                if (overDay !== key) setOverDay(key);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setOverDay((o) => (o === key ? null : o));
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId != null) onReschedule(dragId, key);
                setDragId(null);
                setOverDay(null);
              }}
            >
              <div className="calendar-day-head">
                <span className="calendar-date">{d.getDate()}</span>
                {openCount > MAX_CHIPS && <span className="calendar-count">{openCount}</span>}
              </div>

              <div className="calendar-chips">
                {list.slice(0, MAX_CHIPS).map((t) => (
                  <div
                    key={t.id}
                    className={`calendar-chip ${t.completed ? 'done' : ''} ${dragId === t.id ? 'dragging' : ''}`}
                    draggable={!t.completed}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(t.id));
                      setDragId(t.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverDay(null);
                    }}
                    title={`${t.title}${t.time ? ` · ${formatTime(t.time)}` : ''}`}
                  >
                    <span className="cat-dot" style={{ background: colorOf(t.category) }} />
                    {t.time && <span className="calendar-chip-time">{formatTime(t.time)}</span>}
                    <span className="calendar-chip-title">{t.title}</span>
                  </div>
                ))}
                {list.length > MAX_CHIPS && <span className="calendar-more">+{list.length - MAX_CHIPS} more</span>}
              </div>
            </div>
          );
        })}
      </div>

      <section className="calendar-agenda">
        <div className="section-header">
          <div>
            <h2>{selectedDay === today ? 'Today' : selectedLabel}</h2>
            <p>
              {selectedTasks.length === 0
                ? 'Nothing scheduled.'
                : `${selectedTasks.length} ${selectedTasks.length === 1 ? 'task' : 'tasks'}`}
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={() => onNewTaskOn(selectedDay)}>
            <Plus size={14} />
            Add on this day
          </button>
        </div>
        {selectedTasks.length > 0 && (
          <div className="task-list">
            {selectedTasks.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
