import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, CheckSquare, ListChecks, Plus, Search, Trash2, X } from 'lucide-react';
import TaskCard from '../components/TaskCard';
import QuickAddBar from '../components/QuickAddBar';
import { PRIORITIES } from '../utils/storage';
import { SNOOZE_PRESETS } from '../hooks/useTasks';

const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((p) => [p.id, p.rank]));

const byDue = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '99').localeCompare(b.time || '99');

export default function TasksPage({
  title,
  subtitle,
  tasks,
  emptyTitle,
  emptyDesc,
  categories,
  showStatusFilter = false,
  allowCustomSort = true,
  onNewTask,
  onQuickAdd,
  onReorder,
  bulk,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date');
  const [status, setStatus] = useState('active');
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [drag, setDrag] = useState({ id: null, over: null });

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (showStatusFilter && status === 'active' && t.completed) return false;
        if (showStatusFilter && status === 'done' && !t.completed) return false;
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.subtasks.some((s) => s.title.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'priority') return (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2) || byDue(a, b);
        if (sortBy === 'newest') return b.createdAt - a.createdAt;
        if (sortBy === 'custom') return a.order - b.order;
        return byDue(a, b);
      });
  }, [tasks, search, categoryFilter, sortBy, status, showStatusFilter]);

  // Drop selections that are no longer visible (deleted, filtered out, completed…)
  useEffect(() => {
    setSelected((prev) => {
      const visible = new Set(filteredTasks.map((t) => t.id));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [filteredTasks]);

  const isFiltered = search.trim() !== '' || categoryFilter !== 'All';
  const customSort = sortBy === 'custom' && !selectMode;
  const selectedIds = [...selected];

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exitSelect = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const dragHandlersFor = (task) => ({
    onDragStart: (e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(task.id));
      setDrag({ id: task.id, over: null });
    },
    onDragOver: (e) => {
      if (drag.id == null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (drag.over !== task.id) setDrag((d) => ({ ...d, over: task.id }));
    },
    onDrop: (e) => {
      e.preventDefault();
      if (drag.id != null && drag.id !== task.id) onReorder(drag.id, task.id);
      setDrag({ id: null, over: null });
    },
    onDragEnd: () => setDrag({ id: null, over: null }),
  });

  return (
    <div className="page-enter">
      {onQuickAdd && <QuickAddBar categories={categories} onAdd={onQuickAdd} />}

      <div className="section-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>

        <div className="toolbar">
          {showStatusFilter && (
            <div className="segmented" role="tablist" aria-label="Task status">
              {[
                ['active', 'Active'],
                ['done', 'Done'],
                ['all', 'All'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={status === id}
                  className={status === id ? 'active' : ''}
                  onClick={() => setStatus(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="search-field">
            <Search size={14} className="search-field-icon" />
            <input
              type="search"
              className="inline-input"
              placeholder="Filter tasks..."
              aria-label="Filter tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="inline-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort tasks">
            <option value="date">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="newest">Sort: Newest</option>
            {allowCustomSort && <option value="custom">Sort: Custom (drag)</option>}
          </select>

          {bulk && filteredTasks.length > 0 && (
            <button
              type="button"
              className={`btn-secondary ${selectMode ? 'is-active' : ''}`}
              onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
            >
              <CheckSquare size={14} />
              {selectMode ? 'Done' : 'Select'}
            </button>
          )}
        </div>
      </div>

      <div className="filter-bar">
        {['All', ...categories.map((c) => c.name)].map((cat) => {
          const color = categories.find((c) => c.name === cat)?.color;
          return (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {color && <span className="cat-dot" style={{ background: color }} />}
              {cat}
            </button>
          );
        })}
      </div>

      {customSort && filteredTasks.length > 1 && (
        <p className="hint-line">Drag tasks by the handle to set your own order.</p>
      )}

      {filteredTasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ListChecks size={22} />
          </div>
          <h3>{isFiltered ? 'No tasks match your filters' : emptyTitle}</h3>
          <p>{isFiltered ? 'Try a different search term or category.' : emptyDesc}</p>
          {isFiltered ? (
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: 6 }}
              onClick={() => {
                setSearch('');
                setCategoryFilter('All');
              }}
            >
              Clear filters
            </button>
          ) : (
            <button type="button" className="btn-primary" style={{ marginTop: 6 }} onClick={onNewTask}>
              <Plus size={16} />
              Create Task
            </button>
          )}
        </div>
      ) : (
        <div className="task-list">
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              selectable={selectMode}
              selected={selected.has(task.id)}
              onSelect={toggleSelect}
              draggable={customSort}
              dragState={drag.id === task.id ? 'dragging' : drag.over === task.id ? 'over' : null}
              dragHandlers={dragHandlersFor(task)}
            />
          ))}
        </div>
      )}

      {selectMode && bulk && (
        <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">
          <span className="bulk-count">
            {selected.size} selected
            <button
              type="button"
              className="field-link"
              onClick={() =>
                setSelected(selected.size === filteredTasks.length ? new Set() : new Set(filteredTasks.map((t) => t.id)))
              }
            >
              {selected.size === filteredTasks.length ? 'Clear' : 'Select all'}
            </button>
          </span>

          <div className="bulk-actions">
            <button type="button" className="btn-secondary btn-sm" disabled={!selected.size} onClick={() => bulk.complete(selectedIds)}>
              <CheckCheck size={14} />
              Complete
            </button>

            <select
              className="inline-input inline-sm"
              value=""
              disabled={!selected.size}
              onChange={(e) => e.target.value && bulk.snooze(selectedIds, e.target.value)}
              aria-label="Snooze selected"
            >
              <option value="">Snooze…</option>
              {SNOOZE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              className="inline-input inline-sm"
              value=""
              disabled={!selected.size}
              onChange={(e) => e.target.value && bulk.move(selectedIds, e.target.value)}
              aria-label="Move selected to category"
            >
              <option value="">Move to…</option>
              {categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <button type="button" className="btn-danger btn-sm" disabled={!selected.size} onClick={() => bulk.remove(selectedIds)}>
              <Trash2 size={14} />
              Delete
            </button>

            <button type="button" className="icon-btn icon-btn-sm" onClick={exitSelect} aria-label="Exit selection">
              <X size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

