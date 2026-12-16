import { useCallback, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { loadInitialTasks, makeId, normalizeTask } from '../utils/storage';
import { addDays, formatDateMeta, getToday, nextMonday, toDateKey } from '../utils/dates';
import { nextOccurrence } from '../utils/recurrence';

export const SNOOZE_PRESETS = [
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: '3days', label: 'In 3 days' },
  { id: 'nextweek', label: 'Next week (Mon)' },
];

function snoozeDate(preset) {
  const today = getToday();
  if (preset === '3days') return addDays(today, 3);
  if (preset === 'nextweek') return nextMonday(today);
  return addDays(today, 1);
}

function burst(event) {
  const rect = event?.currentTarget?.getBoundingClientRect?.();
  const origin = rect
    ? { x: (rect.left + rect.width / 2) / window.innerWidth, y: (rect.top + rect.height / 2) / window.innerHeight }
    : { x: 0.5, y: 0.6 };
  confetti({ particleCount: 38, spread: 58, startVelocity: 24, origin, disableForReducedMotion: true });
}

/** Builds the next instance of a repeating task. */
function spawnNext(task) {
  const date = nextOccurrence(task.date, task.repeat);
  if (!date) return null;
  return normalizeTask({
    ...task,
    id: makeId(),
    date,
    completed: false,
    completedAt: null,
    subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
    remindedFor: null,
    focusMinutes: 0,
    createdAt: Date.now(),
    order: task.order + 0.001,
    spawnedId: null,
  });
}

/** Marks a task complete (spawning its next repeat). Returns the updated list and what changed. */
function completeInList(list, taskId) {
  const target = list.find((t) => t.id === taskId);
  if (!target || target.completed) return { list, target: null, spawned: null };
  const spawned = target.repeat !== 'none' ? spawnNext(target) : null;
  const next = list.map((t) =>
    t.id === taskId ? { ...t, completed: true, completedAt: Date.now(), spawnedId: spawned?.id ?? null } : t
  );
  if (spawned) next.splice(next.findIndex((t) => t.id === taskId) + 1, 0, spawned);
  return { list: next, target, spawned };
}

function reopenInList(list, taskId) {
  const target = list.find((t) => t.id === taskId);
  if (!target) return list;
  // Undoing a repeat completion also removes the untouched next instance it created.
  const spawned = target.spawnedId ? list.find((t) => t.id === target.spawnedId) : null;
  const dropSpawned = spawned && !spawned.completed;
  return list
    .filter((t) => !(dropSpawned && t.id === spawned.id))
    .map((t) => (t.id === taskId ? { ...t, completed: false, completedAt: null, spawnedId: null } : t));
}

export default function useTasks({ settings, profile, notify, pushToast }) {
  const [tasks, setTasks] = useState(loadInitialTasks);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  // Keep the ref in sync immediately so back-to-back actions see each other's results.
  const commit = useCallback((next) => {
    tasksRef.current = next;
    setTasks(next);
  }, []);

  const celebrate = useCallback(
    (before, target) => {
      const today = getToday();
      const othersOpen = before.filter((t) => t.id !== target.id && !t.completed && t.date <= today).length;
      if (target.date <= today && othersOpen === 0) {
        notify('Today is clear', 'Every task due today is done. Nice work.');
      }
      const doneToday =
        before.filter((t) => t.completed && t.completedAt && toDateKey(t.completedAt) === today).length + 1;
      if (doneToday === profile.dailyGoal) {
        pushToast(`Daily goal reached: ${doneToday} tasks today`);
        notify('Daily goal reached', `You completed ${doneToday} tasks today.`);
      }
    },
    [notify, pushToast, profile.dailyGoal]
  );

  const toggleTask = useCallback(
    (taskId, event) => {
      const before = tasksRef.current;
      const target = before.find((t) => t.id === taskId);
      if (!target) return;

      if (target.completed) {
        commit(reopenInList(before, taskId));
        return;
      }

      const { list, spawned } = completeInList(before, taskId);
      commit(list);
      celebrate(before, target);
      if (spawned) pushToast(`Repeats: next one ${formatDateMeta(spawned.date).text.toLowerCase()}`);
      if (settings.confetti) burst(event);
    },
    [commit, celebrate, pushToast, settings.confetti]
  );

  const saveTask = useCallback(
    (payload) => {
      const before = tasksRef.current;
      if (payload.id) {
        commit(
          before.map((t) => {
            if (t.id !== payload.id) return t;
            const scheduleChanged = t.date !== payload.date || t.time !== payload.time;
            return normalizeTask({ ...t, ...payload, remindedFor: scheduleChanged ? null : t.remindedFor });
          })
        );
        pushToast('Task updated');
        return null;
      }
      const minOrder = before.reduce((m, t) => Math.min(m, t.order), 0);
      const created = normalizeTask({
        ...payload,
        id: makeId(),
        completed: false,
        createdAt: Date.now(),
        order: minOrder - 1,
      });
      commit([created, ...before]);
      pushToast('Task added to your studio');
      return created;
    },
    [commit, pushToast]
  );

  const restore = useCallback(
    (removed) => {
      // removed: [{ task, index }] in original order
      let next = [...tasksRef.current];
      removed.forEach(({ task, index }) => {
        if (next.some((t) => t.id === task.id)) return;
        next.splice(Math.min(index, next.length), 0, task);
      });
      commit(next);
    },
    [commit]
  );

  const deleteTasks = useCallback(
    (ids) => {
      const idSet = new Set(ids);
      const before = tasksRef.current;
      const removed = before.map((task, index) => ({ task, index })).filter(({ task }) => idSet.has(task.id));
      if (!removed.length) return;
      commit(before.filter((t) => !idSet.has(t.id)));
      const label = removed.length === 1 ? `Deleted "${removed[0].task.title}"` : `Deleted ${removed.length} tasks`;
      pushToast(label, () => restore(removed));
    },
    [commit, pushToast, restore]
  );

  const deleteTask = useCallback((id) => deleteTasks([id]), [deleteTasks]);

  const completeTasks = useCallback(
    (ids) => {
      let list = tasksRef.current;
      let count = 0;
      ids.forEach((id) => {
        const res = completeInList(list, id);
        if (res.target) count += 1;
        list = res.list;
      });
      if (!count) return;
      commit(list);
      pushToast(`Completed ${count} ${count === 1 ? 'task' : 'tasks'}`);
    },
    [commit, pushToast]
  );

  const updateTasks = useCallback(
    (ids, patch, message) => {
      const idSet = new Set(ids);
      const before = tasksRef.current;
      commit(before.map((t) => (idSet.has(t.id) ? normalizeTask({ ...t, ...patch }) : t)));
      if (message) pushToast(message, () => commit(before));
    },
    [commit, pushToast]
  );

  const snoozeTasks = useCallback(
    (ids, preset) => {
      const date = snoozeDate(preset);
      const label = formatDateMeta(date).text;
      updateTasks(ids, { date, remindedFor: null }, `Snoozed to ${label.toLowerCase() === 'tomorrow' ? 'tomorrow' : label}`);
    },
    [updateTasks]
  );

  const rescheduleTask = useCallback(
    (id, date) => {
      const task = tasksRef.current.find((t) => t.id === id);
      if (!task || task.date === date) return;
      updateTasks([id], { date, remindedFor: null }, `Moved to ${formatDateMeta(date).text}`);
    },
    [updateTasks]
  );

  const moveToCategory = useCallback(
    (ids, category) => updateTasks(ids, { category }, `Moved ${ids.length} to ${category}`),
    [updateTasks]
  );

  const toggleSubtask = useCallback(
    (taskId, subId) => {
      commit(
        tasksRef.current.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)) }
            : t
        )
      );
    },
    [commit]
  );

  /** Moves `dragId` to the position of `targetId` in the global custom order. */
  const reorderTask = useCallback(
    (dragId, targetId) => {
      if (dragId === targetId) return;
      const sorted = [...tasksRef.current].sort((a, b) => a.order - b.order);
      const from = sorted.findIndex((t) => t.id === dragId);
      const to = sorted.findIndex((t) => t.id === targetId);
      if (from < 0 || to < 0) return;
      const [moved] = sorted.splice(from, 1);
      sorted.splice(to, 0, moved);
      const orderOf = new Map(sorted.map((t, i) => [t.id, i]));
      commit(tasksRef.current.map((t) => ({ ...t, order: orderOf.get(t.id) })));
    },
    [commit]
  );

  const addFocusMinutes = useCallback(
    (taskId, minutes) => {
      commit(tasksRef.current.map((t) => (t.id === taskId ? { ...t, focusMinutes: t.focusMinutes + minutes } : t)));
    },
    [commit]
  );

  const markReminded = useCallback(
    (entries) => {
      const keyById = new Map(entries.map((e) => [e.id, e.key]));
      commit(tasksRef.current.map((t) => (keyById.has(t.id) ? { ...t, remindedFor: keyById.get(t.id) } : t)));
    },
    [commit]
  );

  const renameCategory = useCallback(
    (from, to) => {
      commit(tasksRef.current.map((t) => (t.category === from ? { ...t, category: to } : t)));
    },
    [commit]
  );

  return {
    tasks,
    tasksRef,
    replaceTasks: commit,
    toggleTask,
    saveTask,
    deleteTask,
    deleteTasks,
    completeTasks,
    snoozeTasks,
    rescheduleTask,
    moveToCategory,
    toggleSubtask,
    reorderTask,
    addFocusMinutes,
    markReminded,
    renameCategory,
  };
}
