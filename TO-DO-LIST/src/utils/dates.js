/** Date helpers. Dates are stored as local 'YYYY-MM-DD' keys and times as 'HH:MM'. */

export function toDateKey(input) {
  const d = input instanceof Date ? input : new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key) {
  return new Date(`${key}T00:00:00`);
}

export function getToday(now = new Date()) {
  return toDateKey(now);
}

export function addDays(key, delta) {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getTomorrow(now = new Date()) {
  return addDays(getToday(now), 1);
}

/** Monday of the week containing `key`. */
export function startOfWeek(key) {
  const d = fromDateKey(key);
  const offset = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(key, -offset);
}

/** Next Monday strictly after `key`. */
export function nextMonday(key) {
  return addDays(startOfWeek(key), 7);
}

export function isValidDateKey(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(fromDateKey(v).getTime());
}

export function isValidTime(v) {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function formatTime(time) {
  if (!isValidTime(time)) return '';
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateMeta(dateStr, completed, now = new Date()) {
  if (!dateStr) return { text: 'No date', state: 'normal' };
  const today = getToday(now);

  if (dateStr === today) return { text: 'Today', state: 'today' };
  if (dateStr === getTomorrow(now)) return { text: 'Tomorrow', state: 'normal' };

  const parsed = fromDateKey(dateStr);
  if (Number.isNaN(parsed.getTime())) return { text: dateStr, state: 'normal' };
  const sameYear = parsed.getFullYear() === now.getFullYear();
  const text = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });

  if (!completed && dateStr < today) return { text: `Overdue · ${text}`, state: 'overdue' };
  return { text, state: 'normal' };
}

export function getGreeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
