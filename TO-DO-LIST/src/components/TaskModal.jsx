import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PRIORITIES, makeId } from '../utils/storage';
import { getToday } from '../utils/dates';
import { REPEAT_OPTIONS } from '../utils/recurrence';

const EMPTY = {
  title: '',
  description: '',
  date: '',
  time: '',
  priority: 'medium',
  category: '',
  repeat: 'none',
  subtasks: [],
};

export default function TaskModal({ isOpen, editingTask, defaults, categories, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [newSub, setNewSub] = useState('');
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const base = editingTask || { ...EMPTY, ...defaults };
    setForm({
      title: base.title || '',
      description: base.description || '',
      date: base.date || getToday(),
      time: base.time || '',
      priority: base.priority || 'medium',
      category: base.category || categories[0]?.name || 'Personal',
      repeat: base.repeat || 'none',
      subtasks: (base.subtasks || []).map((s) => ({ ...s })),
    });
    setNewSub('');
    const timer = setTimeout(() => titleInputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen, editingTask, defaults, categories]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addSubtask = () => {
    const title = newSub.trim();
    if (!title) return;
    setForm((f) => ({ ...f, subtasks: [...f.subtasks, { id: makeId(), title, done: false }] }));
    setNewSub('');
  };

  const updateSub = (id, patch) =>
    setForm((f) => ({ ...f, subtasks: f.subtasks.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  const removeSub = (id) => setForm((f) => ({ ...f, subtasks: f.subtasks.filter((s) => s.id !== id) }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title || !form.date) return;
    // Include a half-typed checklist item instead of silently dropping it
    const pending = newSub.trim() ? [{ id: makeId(), title: newSub.trim(), done: false }] : [];
    onSave({
      id: editingTask?.id,
      title,
      description: form.description.trim(),
      date: form.date,
      time: form.time,
      priority: form.priority,
      category: form.category,
      repeat: form.repeat,
      subtasks: [...form.subtasks, ...pending].filter((s) => s.title.trim()),
    });
  };

  const categoryMissing = form.category && !categories.some((c) => c.name === form.category);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box modal-wide" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <div className="modal-header">
          <h2 id="task-modal-title">{editingTask ? 'Edit Task' : 'Craft New Task'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="task-title">Task Title</label>
            <input
              ref={titleInputRef}
              id="task-title"
              type="text"
              maxLength={300}
              placeholder="e.g., Design system typography polish"
              value={form.title}
              onChange={set('title')}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="task-desc">Notes / Context</label>
            <textarea
              id="task-desc"
              rows={2}
              placeholder="Add helpful context or links..."
              value={form.description}
              onChange={set('description')}
            />
          </div>

          <div className="field-grid field-grid-3">
            <div className="field">
              <label htmlFor="task-date">Due Date</label>
              <input id="task-date" type="date" value={form.date} onChange={set('date')} required />
            </div>

            <div className="field">
              <label htmlFor="task-time">
                Time
                {form.time && (
                  <button type="button" className="field-link" onClick={() => setForm((f) => ({ ...f, time: '' }))}>
                    clear
                  </button>
                )}
              </label>
              <input id="task-time" type="time" value={form.time} onChange={set('time')} />
            </div>

            <div className="field">
              <label htmlFor="task-repeat">Repeat</label>
              <select id="task-repeat" value={form.repeat} onChange={set('repeat')}>
                {REPEAT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="task-category">Category</label>
              <select id="task-category" value={form.category} onChange={set('category')}>
                {categoryMissing && <option value={form.category}>{form.category}</option>}
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label id="priority-label">Priority</label>
              <div className="segmented segmented-full" role="radiogroup" aria-labelledby="priority-label">
                {PRIORITIES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={form.priority === p.id}
                    className={form.priority === p.id ? 'active' : ''}
                    onClick={() => setForm((f) => ({ ...f, priority: p.id }))}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="task-new-sub">
              Checklist
              {form.subtasks.length > 0 && (
                <span className="field-counter">
                  {form.subtasks.filter((s) => s.done).length}/{form.subtasks.length} done
                </span>
              )}
            </label>
            {form.subtasks.length > 0 && (
              <ul className="subtask-editor">
                {form.subtasks.map((s) => (
                  <li key={s.id}>
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={() => updateSub(s.id, { done: !s.done })}
                      aria-label={`Mark "${s.title}" done`}
                    />
                    <input
                      type="text"
                      className="subtask-input"
                      value={s.title}
                      maxLength={200}
                      onChange={(e) => updateSub(s.id, { title: e.target.value })}
                      aria-label="Checklist item"
                    />
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm danger"
                      onClick={() => removeSub(s.id)}
                      aria-label={`Remove "${s.title}"`}
                    >
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="subtask-add">
              <input
                id="task-new-sub"
                type="text"
                maxLength={200}
                placeholder="Add a step and press Enter"
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
              />
              <button type="button" className="btn-secondary" onClick={addSubtask} disabled={!newSub.trim()}>
                <Plus size={14} />
                Add
              </button>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
