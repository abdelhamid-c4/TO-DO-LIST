import { addDays, fromDateKey, getToday, startOfWeek, toDateKey } from './dates';

/** Map of 'YYYY-MM-DD' → number of tasks completed that day. */
export function completionsByDay(tasks) {
  const byDay = new Map();
  tasks.forEach((t) => {
    if (!t.completed || !t.completedAt) return;
    const key = toDateKey(t.completedAt);
    byDay.set(key, (byDay.get(key) || 0) + 1);
  });
  return byDay;
}

function focusMinutesBetween(sessions, fromKey, toKey) {
  return sessions.reduce((sum, s) => {
    const key = toDateKey(s.endedAt);
    return key >= fromKey && key <= toKey ? sum + s.minutes : sum;
  }, 0);
}

export function computeProfileStats(tasks, { categories = [], sessions = [], now = new Date() } = {}) {
  const today = getToday(now);
  const completedTasks = tasks.filter((t) => t.completed);
  const byDay = completionsByDay(tasks);

  // Current streak: consecutive days with ≥1 completion, ending today (or yesterday if today is still open)
  let cursor = byDay.has(today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (byDay.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let bestStreak = 0;
  let run = 0;
  let prev = null;
  [...byDay.keys()].sort().forEach((key) => {
    run = prev && addDays(prev, 1) === key ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = key;
  });

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    const d = fromDateKey(key);
    return {
      key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      full: d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
      count: byDay.get(key) || 0,
      isToday: key === today,
    };
  });

  const names = categories.length ? categories.map((c) => c.name) : [...new Set(tasks.map((t) => t.category))];
  const byCategory = names.map((name) => {
    const inCat = tasks.filter((t) => t.category === name);
    return { name, total: inCat.length, done: inCat.filter((t) => t.completed).length };
  });

  const overdue = tasks.filter((t) => !t.completed && t.date < today).length;
  const upcoming = tasks.filter((t) => !t.completed && t.date > today).length;
  const focusTotal = sessions.reduce((sum, s) => sum + s.minutes, 0);

  return {
    total: tasks.length,
    completed: completedTasks.length,
    rate: tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0,
    doneToday: byDay.get(today) || 0,
    currentStreak,
    bestStreak,
    last7,
    byCategory,
    overdue,
    upcoming,
    focusTotal,
    focusWeek: focusMinutesBetween(sessions, addDays(today, -6), today),
    sessionsCount: sessions.length,
    level: Math.floor(completedTasks.length / 10) + 1,
    levelProgress: (completedTasks.length % 10) * 10,
  };
}

export const ACHIEVEMENTS = [
  { id: 'first', title: 'First Step', desc: 'Complete your first task', test: (s) => s.completed >= 1 },
  { id: 'ten', title: 'Ten Down', desc: 'Complete 10 tasks', test: (s) => s.completed >= 10 },
  { id: 'fifty', title: 'Half Century', desc: 'Complete 50 tasks', test: (s) => s.completed >= 50 },
  { id: 'streak3', title: 'On a Roll', desc: 'Reach a 3-day streak', test: (s) => s.bestStreak >= 3 },
  { id: 'streak7', title: 'Week Warrior', desc: 'Reach a 7-day streak', test: (s) => s.bestStreak >= 7 },
  { id: 'planner', title: 'Planner', desc: 'Have 5 upcoming tasks scheduled', test: (s) => s.upcoming >= 5 },
  { id: 'explorer', title: 'Explorer', desc: 'Use every category', test: (s) => s.byCategory.length > 0 && s.byCategory.every((c) => c.total > 0) },
  { id: 'clean', title: 'Clean Slate', desc: '5+ tasks and nothing overdue', test: (s) => s.total >= 5 && s.overdue === 0 },
  { id: 'focus1', title: 'Deep Work', desc: 'Finish a focus session', test: (s) => s.sessionsCount >= 1 },
  { id: 'focus10h', title: 'Ten Hours In', desc: 'Log 10 hours of focus', test: (s) => s.focusTotal >= 600 },
];

/**
 * Year heatmap: columns are weeks (Mon→Sun), oldest first, ending with the current week.
 * Each cell: { key, count, level 0–4, future }.
 */
export function computeHeatmap(tasks, { weeks = 53, now = new Date() } = {}) {
  const today = getToday(now);
  const byDay = completionsByDay(tasks);
  const firstMonday = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const levelOf = (n) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4);

  const columns = [];
  const months = [];
  let total = 0;
  let activeDays = 0;
  for (let w = 0; w < weeks; w += 1) {
    const col = [];
    for (let d = 0; d < 7; d += 1) {
      const key = addDays(firstMonday, w * 7 + d);
      const count = byDay.get(key) || 0;
      if (key <= today) {
        total += count;
        if (count) activeDays += 1;
      }
      col.push({ key, count, level: levelOf(count), future: key > today });
    }
    const first = fromDateKey(col[0].key);
    if (w === 0 || first.getDate() <= 7) {
      months.push({ index: w, label: first.toLocaleDateString('en-US', { month: 'short' }) });
    }
    columns.push(col);
  }
  return { columns, months, total, activeDays };
}

/**
 * Weekly review for the Mon–Sun week starting at `weekStart`, compared with the week before.
 */
export function computeWeekReview(tasks, sessions, weekStart, now = new Date()) {
  const today = getToday(now);
  const weekEnd = addDays(weekStart, 6);
  const inRange = (key, from, to) => key >= from && key <= to;

  const completedIn = (from, to) =>
    tasks.filter((t) => t.completed && t.completedAt && inRange(toDateKey(t.completedAt), from, to));

  const completed = completedIn(weekStart, weekEnd).sort((a, b) => a.completedAt - b.completedAt);
  const previous = completedIn(addDays(weekStart, -7), addDays(weekStart, -1));

  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(weekStart, i);
    const d = fromDateKey(key);
    const items = completed.filter((t) => toDateKey(t.completedAt) === key);
    return {
      key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      full: d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
      count: items.length,
      items,
      isToday: key === today,
      future: key > today,
    };
  });

  const busiest = days.reduce((best, d) => (d.count > (best?.count ?? 0) ? d : best), null);

  // Slipped: due this week (up to today), still open
  const slipped = tasks
    .filter((t) => !t.completed && inRange(t.date, weekStart, weekEnd) && t.date < today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const dueThisWeek = tasks.filter((t) => inRange(t.date, weekStart, weekEnd));
  const onTime = dueThisWeek.filter(
    (t) => t.completed && t.completedAt && toDateKey(t.completedAt) <= t.date
  ).length;

  const byCategory = new Map();
  completed.forEach((t) => byCategory.set(t.category, (byCategory.get(t.category) || 0) + 1));

  return {
    weekStart,
    weekEnd,
    completed,
    completedCount: completed.length,
    previousCount: previous.length,
    delta: completed.length - previous.length,
    focusMinutes: focusMinutesBetween(sessions, weekStart, weekEnd),
    previousFocus: focusMinutesBetween(sessions, addDays(weekStart, -7), addDays(weekStart, -1)),
    days,
    busiest: busiest && busiest.count > 0 ? busiest : null,
    slipped,
    dueCount: dueThisWeek.length,
    onTimeRate: dueThisWeek.length ? Math.round((onTime / dueThisWeek.length) * 100) : null,
    byCategory: [...byCategory.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}

export function formatMinutes(min) {
  if (!min) return '0m';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
