import React, { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Calendar,
  Check,
  ChevronDown,
  GripVertical,
  ListChecks,
  Pencil,
  Repeat,
  Timer,
  Trash2,
} from 'lucide-react';
import { useTaskActions } from '../context/TaskActions';
import { formatDateMeta, formatTime } from '../utils/dates';
import { REPEAT_SHORT } from '../utils/recurrence';
import { formatMinutes } from '../utils/stats';
import { SNOOZE_PRESETS } from '../hooks/useTasks';

function SnoozeMenu({ onPick, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) onClose();
    };
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="popover" ref={ref} role="menu">
      <div className="popover-label">Snooze until</div>
      {SNOOZE_PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="menuitem"
          className="popover-item"
          onClick={() => {
            onPick(p.id);
            onClose();
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export default function TaskCard({
  task,
  selectable = false,
  selected = false,
  onSelect,
  draggable = false,
  dragState,
  dragHandlers,
  compact = false,
}) {
  const { toggle, edit, remove, toggleSubtask, snooze, startFocus, focusTaskId, categoryColor } = useTaskActions();
  const [expanded, setExpanded] = useState(false);
  const [snoozeOpen, setSnoozeOpen] = useState(false);

  const dateMeta = formatDateMeta(task.date, task.completed);
  const subDone = task.subtasks.filter((s) => s.done).length;
  const hasSubs = task.subtasks.length > 0;
  const isFocusing = focusTaskId === task.id;

  return (
    <article
      className={[
        'task-card',
        task.completed && 'is-completed',
        selected && 'is-selected',
        isFocusing && 'is-focusing',
        dragState === 'dragging' && 'is-dragging',
        dragState === 'over' && 'is-drop-target',
        snoozeOpen && 'has-popover',
      ]
        .filter(Boolean)
        .join(' ')}
      draggable={draggable}
      {...(draggable ? dragHandlers : {})}
    >
      <div className="task-left">
        {draggable && (
          <span className="drag-handle" aria-hidden="true" title="Drag to reorder">
            <GripVertical size={15} />
          </span>
        )}

        {selectable && (
          <input
            type="checkbox"
            className="select-box"
            checked={selected}
            onChange={() => onSelect(task.id)}
            aria-label={`Select "${task.title}"`}
          />
        )}

        <button
          type="button"
          className={`task-check ${task.completed ? 'checked' : ''}`}
          onClick={(e) => toggle(task.id, e)}
          aria-label={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
        >
          {task.completed && <Check size={14} strokeWidth={3} />}
        </button>

        <div className="task-body">
          <div className="task-title-row">
            <h3 className={`task-title ${task.completed ? 'done' : ''}`}>{task.title}</h3>
            {isFocusing && <span className="focus-live">Focusing</span>}
          </div>

          {task.description && !compact ? <p className="task-desc">{task.description}</p> : null}

          <div className="task-meta-row">
            <span className={`pill priority-${task.priority}`}>
              <span className="pill-dot" />
              {task.priority.toUpperCase()}
            </span>

            <span className="pill">
              <span className="cat-dot" style={{ background: categoryColor(task.category) }} />
              {task.category}
            </span>

            <span
              className={`pill ${
                dateMeta.state === 'overdue' ? 'date-overdue' : dateMeta.state === 'today' ? 'date-today' : ''
              }`}
            >
              <Calendar size={11} />
              {dateMeta.text}
              {task.time && ` · ${formatTime(task.time)}`}
            </span>

            {task.repeat !== 'none' && (
              <span className="pill" title="Repeating task">
                <Repeat size={11} />
                {REPEAT_SHORT[task.repeat]}
              </span>
            )}

            {hasSubs && (
              <button
                type="button"
                className={`pill pill-button ${subDone === task.subtasks.length ? 'pill-done' : ''}`}
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                title={expanded ? 'Hide checklist' : 'Show checklist'}
              >
                <ListChecks size={11} />
                {subDone}/{task.subtasks.length}
                <ChevronDown size={11} className={`chev ${expanded ? 'open' : ''}`} />
              </button>
            )}

            {task.focusMinutes > 0 && (
              <span className="pill" title="Time focused on this task">
                <Timer size={11} />
                {formatMinutes(task.focusMinutes)}
              </span>
            )}
          </div>

          {hasSubs && (
            <div className="subtask-progress" aria-hidden="true">
              <div style={{ width: `${(subDone / task.subtasks.length) * 100}%` }} />
            </div>
          )}

          {expanded && hasSubs && (
            <ul className="subtask-list">
              {task.subtasks.map((s) => (
                <li key={s.id}>
                  <label className={s.done ? 'done' : ''}>
                    <input type="checkbox" checked={s.done} onChange={() => toggleSubtask(task.id, s.id)} />
                    <span>{s.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="task-right">
        {!task.completed && (
          <>
            <button
              type="button"
              className={`icon-btn ${isFocusing ? 'active' : ''}`}
              onClick={() => startFocus(task)}
              title={isFocusing ? 'Focusing on this task' : 'Start focus timer'}
              aria-label="Start focus timer"
            >
              <Timer size={15} />
            </button>

            <div className="popover-anchor">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSnoozeOpen((v) => !v)}
                title="Snooze"
                aria-label="Snooze"
                aria-haspopup="menu"
                aria-expanded={snoozeOpen}
              >
                <AlarmClock size={15} />
              </button>
              {snoozeOpen && (
                <SnoozeMenu onPick={(preset) => snooze([task.id], preset)} onClose={() => setSnoozeOpen(false)} />
              )}
            </div>
          </>
        )}

        <button type="button" className="icon-btn" onClick={() => edit(task)} title="Edit task" aria-label="Edit task">
          <Pencil size={15} />
        </button>

        <button
          type="button"
          className="icon-btn danger"
          onClick={() => remove(task.id)}
          title="Delete task"
          aria-label="Delete task"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  );
}

