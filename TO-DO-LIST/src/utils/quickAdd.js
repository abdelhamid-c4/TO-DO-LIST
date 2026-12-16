/**
 * Natural-language quick add.
 *
 *   "Call mom tomorrow 6pm #Personal !high"
 *   "Gym every weekday 7:30am #Health"
 *   "Pay rent monthly on dec 1 !urgent"
 *
 * Recognises dates (today, tomorrow, tonight, weekdays, next week, in N days/weeks,
 * "dec 20", "20 december", 2026-12-20), times (6pm, 6:30 pm, 18:00, noon, midnight),
 * repeats (daily, every day, every weekday, weekly, every monday, monthly),
 * priority (!low !medium !high !urgent, or !1 = urgent … !4 = low) and #Category.
 * Everything recognised is removed from the title.
 */
import { addDays, formatTime, fromDateKey, getToday, nextMonday, toDateKey } from './dates';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY_RE = '(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday|sday)?';
const WEEKDAY_FULL_RE = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';

const PRIORITY_MAP = {
  urgent: 'urgent', '1': 'urgent',
  high: 'high', '2': 'high',
  medium: 'medium', med: 'medium', '3': 'medium',
  low: 'low', '4': 'low',
};

function weekdayIndex(token) {
  const t = token.toLowerCase().slice(0, 3);
  return WEEKDAYS.findIndex((d) => d.startsWith(t));
}

/** Next date (today included) that falls on weekday `idx`. */
function upcomingWeekday(today, idx) {
  const diff = (idx - fromDateKey(today).getDay() + 7) % 7;
  return addDays(today, diff);
}

function monthDay(today, monthToken, day) {
  const month = MONTHS.indexOf(monthToken.toLowerCase().slice(0, 3));
  const d = Number(day);
  if (month < 0 || d < 1 || d > 31) return null;
  const now = fromDateKey(today);
  let candidate = new Date(now.getFullYear(), month, d);
  if (candidate.getMonth() !== month) return null; // e.g. Feb 31
  if (toDateKey(candidate) < today) candidate = new Date(now.getFullYear() + 1, month, d);
  return toDateKey(candidate);
}

function to24h(hour, minute, meridiem) {
  let h = Number(hour);
  const m = Number(minute || 0);
  if (m > 59) return null;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    const pm = meridiem.toLowerCase().startsWith('p');
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else if (h > 23) {
    return null;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseQuickAdd(input, { categories = [], now = new Date() } = {}) {
  const today = getToday(now);
  let text = ` ${String(input || '')} `;
  const result = { title: '', date: null, time: '', priority: null, category: null, repeat: 'none' };

  /** Find the first match of `re`, let `fn` interpret it; if fn returns true the match is removed. */
  const take = (re, fn) => {
    const m = text.match(re);
    if (m && fn(m) !== false) {
      text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
      return true;
    }
    return false;
  };
  const W = (s) => new RegExp(`(?<=\\s)(?:${s})(?=[\\s,.!?]|$)`, 'i');

  // Repeats (before dates so "every monday" isn't read as a plain weekday)
  take(W(`every\\s+${WEEKDAY_RE}`), (m) => {
    result.repeat = 'weekly';
    result.date = upcomingWeekday(today, weekdayIndex(m[1]));
  });
  if (result.repeat === 'none') {
    take(W('(?:every\\s+weekday|weekdays)'), () => {
      result.repeat = 'weekdays';
    }) ||
      take(W('(?:every\\s+day|daily|everyday)'), () => {
        result.repeat = 'daily';
      }) ||
      take(W('(?:every\\s+week|weekly)'), () => {
        result.repeat = 'weekly';
      }) ||
      take(W('(?:every\\s+month|monthly)'), () => {
        result.repeat = 'monthly';
      });
  }

  // Dates
  const datePatterns = [
    [W('(?:on\\s+)?(\\d{4})-(\\d{2})-(\\d{2})'), (m) => {
      const key = `${m[1]}-${m[2]}-${m[3]}`;
      if (Number.isNaN(fromDateKey(key).getTime())) return false;
      result.date = key;
    }],
    [W('(?:on\\s+)?today|tod'), () => { result.date = today; }],
    [W('tonight'), () => { result.date = today; if (!result.time) result.time = '20:00'; }],
    [W('(?:tomorrow|tmrw|tmr)'), () => { result.date = addDays(today, 1); }],
    [W('next\\s+week'), () => { result.date = nextMonday(today); }],
    [W('next\\s+month'), () => {
      const d = fromDateKey(today);
      result.date = toDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    }],
    [W('in\\s+(\\d{1,3})\\s+(day|days|week|weeks)'), (m) => {
      const n = Number(m[1]) * (m[2].startsWith('week') ? 7 : 1);
      result.date = addDays(today, n);
    }],
    [W(`(?:on\\s+)?next\\s+${WEEKDAY_RE}`), (m) => {
      // "next friday" = the first Friday strictly after today
      result.date = upcomingWeekday(addDays(today, 1), weekdayIndex(m[1]));
    }],
    [W(`(?:on\\s+)?${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?`), (m) => {
      const key = monthDay(today, m[1], m[2]);
      if (!key) return false;
      result.date = key;
    }],
    [W(`(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}`), (m) => {
      const key = monthDay(today, m[2], m[1]);
      if (!key) return false;
      result.date = key;
    }],
    // Bare weekdays need the full name ("sun cream" must not become Sunday); "on mon" is fine.
    [W(`on\\s+${WEEKDAY_RE}|${WEEKDAY_FULL_RE}`), (m) => {
      result.date = upcomingWeekday(today, weekdayIndex(m[1] || m[2]));
    }],
  ];
  if (!result.date) {
    for (const [re, fn] of datePatterns) {
      if (take(re, fn)) break;
    }
  } else {
    // A repeat already set the date ("every monday"); still allow an explicit start like "dec 1"
    for (const [re, fn] of datePatterns.slice(0, 1).concat(datePatterns.slice(8, 10))) {
      if (take(re, fn)) break;
    }
  }

  // Times
  take(W('(?:at\\s+)?noon'), () => { result.time = '12:00'; }) ||
    take(W('(?:at\\s+)?midnight'), () => { result.time = '00:00'; }) ||
    take(W('(?:at\\s+|@)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)'), (m) => {
      const t = to24h(m[1], m[2], m[3]);
      if (!t) return false;
      result.time = t;
    }) ||
    take(W('(?:at\\s+|@)?([01]?\\d|2[0-3]):([0-5]\\d)'), (m) => {
      result.time = to24h(m[1], m[2]);
    });

  // Priority
  take(W('!(urgent|high|medium|med|low|[1-4])'), (m) => {
    result.priority = PRIORITY_MAP[m[1].toLowerCase()];
  });

  // Category: #Name (matched case-insensitively; spaces in names can be omitted)
  take(/(?<=\s)#([\p{L}\p{N}_-]+)/u, (m) => {
    const wanted = m[1].toLowerCase();
    const match = categories.find((c) => c.name.toLowerCase().replace(/\s+/g, '') === wanted);
    if (!match) return false;
    result.category = match.name;
  });

  result.title = text
    .replace(/\s+(?:on|at|by|due)\s*$/i, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/[,\s]+$/, '');

  return result;
}

/** Human-readable chips describing what was parsed (for the live preview). */
export function describeParsed(parsed, { now = new Date() } = {}) {
  const chips = [];
  if (parsed.date) {
    const today = getToday(now);
    const label =
      parsed.date === today
        ? 'Today'
        : parsed.date === addDays(today, 1)
          ? 'Tomorrow'
          : fromDateKey(parsed.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    chips.push({ kind: 'date', label });
  }
  if (parsed.time) chips.push({ kind: 'time', label: formatTime(parsed.time) });
  if (parsed.repeat !== 'none') chips.push({ kind: 'repeat', label: parsed.repeat });
  if (parsed.priority) chips.push({ kind: 'priority', label: parsed.priority });
  if (parsed.category) chips.push({ kind: 'category', label: parsed.category });
  return chips;
}
