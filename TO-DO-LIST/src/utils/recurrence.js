import { addDays, fromDateKey, getToday, toDateKey } from './dates';

export const REPEAT_OPTIONS = [
  { id: 'none', label: 'Does not repeat' },
  { id: 'daily', label: 'Every day' },
  { id: 'weekdays', label: 'Every weekday (Mon–Fri)' },
  { id: 'weekly', label: 'Every week' },
  { id: 'monthly', label: 'Every month' },
];

export const REPEAT_SHORT = {
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export function isRepeat(value) {
  return REPEAT_OPTIONS.some((o) => o.id === value);
}

function step(key, repeat) {
  switch (repeat) {
    case 'daily':
      return addDays(key, 1);
    case 'weekdays': {
      let next = addDays(key, 1);
      while ([0, 6].includes(fromDateKey(next).getDay())) next = addDays(next, 1);
      return next;
    }
    case 'weekly':
      return addDays(key, 7);
    case 'monthly': {
      const d = fromDateKey(key);
      const day = d.getDate();
      const target = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(day, lastDay)); // Jan 31 → Feb 28/29
      return toDateKey(target);
    }
    default:
      return null;
  }
}

/**
 * The next due date after `key` for a repeating task.
 * Skips past dates, so completing an old overdue repeat schedules the next one from today on.
 */
export function nextOccurrence(key, repeat, today = getToday()) {
  if (!repeat || repeat === 'none') return null;
  let next = step(key, repeat);
  let guard = 0;
  while (next && next < today && guard < 1000) {
    next = step(next, repeat);
    guard += 1;
  }
  return next;
}
