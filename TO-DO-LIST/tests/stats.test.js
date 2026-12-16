import { describe, expect, it } from 'vitest';
import { computeHeatmap, computeProfileStats, computeWeekReview, formatMinutes } from '../src/utils/stats';

const now = new Date(2026, 11, 16, 12, 0); // Wed 16 Dec 2026
const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime();
const done = (id, ts, extra = {}) => ({ id, title: `t${id}`, completed: true, completedAt: ts, date: '2026-12-01', category: 'Work', ...extra });

describe('computeProfileStats', () => {
  it('counts current and best streaks', () => {
    const tasks = [
      done(1, at(2026, 12, 16)),
      done(2, at(2026, 12, 15)),
      done(3, at(2026, 12, 14)),
      done(4, at(2026, 12, 10)),
      done(5, at(2026, 12, 9)),
      done(6, at(2026, 12, 8)),
      done(7, at(2026, 12, 7)),
    ];
    const s = computeProfileStats(tasks, { now });
    expect(s.currentStreak).toBe(3);
    expect(s.bestStreak).toBe(4);
    expect(s.doneToday).toBe(1);
  });

  it('keeps the streak alive until the end of today', () => {
    const s = computeProfileStats([done(1, at(2026, 12, 15)), done(2, at(2026, 12, 14))], { now });
    expect(s.currentStreak).toBe(2);
  });

  it('sums focus minutes for the last 7 days', () => {
    const sessions = [
      { minutes: 25, endedAt: at(2026, 12, 16) },
      { minutes: 25, endedAt: at(2026, 12, 10) },
      { minutes: 50, endedAt: at(2026, 12, 1) },
    ];
    const s = computeProfileStats([], { sessions, now });
    expect(s.focusWeek).toBe(50);
    expect(s.focusTotal).toBe(100);
  });
});

describe('computeHeatmap', () => {
  it('builds 53 Monday-first weeks ending this week', () => {
    const h = computeHeatmap([done(1, at(2026, 12, 16)), done(2, at(2026, 12, 16)), done(3, at(2026, 12, 14))], { now });
    expect(h.columns).toHaveLength(53);
    const last = h.columns[52];
    expect(last[0].key).toBe('2026-12-14'); // Monday
    expect(last[2]).toMatchObject({ key: '2026-12-16', count: 2, level: 2 });
    expect(last[3].future).toBe(true);
    expect(h.total).toBe(3);
    expect(h.activeDays).toBe(2);
  });
});

describe('computeWeekReview', () => {
  it('compares with last week and lists slipped tasks', () => {
    const tasks = [
      done(1, at(2026, 12, 14), { date: '2026-12-14' }),
      done(2, at(2026, 12, 15), { date: '2026-12-14' }), // late
      done(3, at(2026, 12, 9)),
      { id: 4, title: 'missed', completed: false, date: '2026-12-15', category: 'Work' },
      { id: 5, title: 'not yet', completed: false, date: '2026-12-18', category: 'Work' },
    ];
    const r = computeWeekReview(tasks, [], '2026-12-14', now);
    expect(r.completedCount).toBe(2);
    expect(r.previousCount).toBe(1);
    expect(r.delta).toBe(1);
    expect(r.slipped.map((t) => t.id)).toEqual([4]);
    expect(r.dueCount).toBe(4);
    expect(r.onTimeRate).toBe(25);
    expect(r.busiest.key).toBe('2026-12-14');
  });
});

it('formatMinutes', () => {
  expect(formatMinutes(0)).toBe('0m');
  expect(formatMinutes(45)).toBe('45m');
  expect(formatMinutes(120)).toBe('2h');
  expect(formatMinutes(135)).toBe('2h 15m');
});
