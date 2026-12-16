import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '../src/utils/quickAdd';
import { DEFAULT_CATEGORIES } from '../src/utils/storage';

// Wednesday 16 Dec 2026, 10:00 local
const now = new Date(2026, 11, 16, 10, 0);
const parse = (text) => parseQuickAdd(text, { categories: DEFAULT_CATEGORIES, now });

describe('parseQuickAdd', () => {
  it('parses the full example', () => {
    expect(parse('Call mom tomorrow 6pm #Personal !high')).toEqual({
      title: 'Call mom',
      date: '2026-12-17',
      time: '18:00',
      priority: 'high',
      category: 'Personal',
      repeat: 'none',
    });
  });

  it('leaves plain text alone', () => {
    const r = parse('Buy sun cream and 2 apples');
    expect(r.title).toBe('Buy sun cream and 2 apples');
    expect(r.date).toBeNull();
    expect(r.time).toBe('');
  });

  it.each([
    ['today', '2026-12-16'],
    ['tomorrow', '2026-12-17'],
    ['tmr', '2026-12-17'],
    ['friday', '2026-12-18'],
    ['wednesday', '2026-12-16'],
    ['on mon', '2026-12-21'],
    ['next wednesday', '2026-12-23'],
    ['next week', '2026-12-21'],
    ['in 3 days', '2026-12-19'],
    ['in 2 weeks', '2026-12-30'],
    ['dec 20', '2026-12-20'],
    ['20th december', '2026-12-20'],
    ['jan 5', '2027-01-05'],
    ['dec 1', '2027-12-01'],
    ['2027-03-04', '2027-03-04'],
  ])('date: "%s"', (phrase, expected) => {
    const r = parse(`Task ${phrase}`);
    expect(r.date).toBe(expected);
    expect(r.title).toBe('Task');
  });

  it.each([
    ['6pm', '18:00'],
    ['at 6:30 pm', '18:30'],
    ['12am', '00:00'],
    ['12pm', '12:00'],
    ['18:45', '18:45'],
    ['noon', '12:00'],
    ['at midnight', '00:00'],
  ])('time: "%s"', (phrase, expected) => {
    const r = parse(`Task ${phrase}`);
    expect(r.time).toBe(expected);
    expect(r.title).toBe('Task');
  });

  it('tonight sets today 8pm unless a time is given', () => {
    expect(parse('Read tonight')).toMatchObject({ date: '2026-12-16', time: '20:00', title: 'Read' });
    expect(parse('Read tonight 10pm')).toMatchObject({ date: '2026-12-16', time: '22:00' });
  });

  it.each([
    ['daily', 'daily'],
    ['every day', 'daily'],
    ['every weekday', 'weekdays'],
    ['weekly', 'weekly'],
    ['monthly', 'monthly'],
  ])('repeat: "%s"', (phrase, expected) => {
    const r = parse(`Gym ${phrase}`);
    expect(r.repeat).toBe(expected);
    expect(r.title).toBe('Gym');
  });

  it('every <weekday> repeats weekly from that day', () => {
    expect(parse('Team sync every monday 9am')).toMatchObject({
      title: 'Team sync',
      repeat: 'weekly',
      date: '2026-12-21',
      time: '09:00',
    });
  });

  it('repeat with an explicit start date', () => {
    expect(parse('Pay rent monthly dec 1')).toMatchObject({ repeat: 'monthly', date: '2027-12-01', title: 'Pay rent' });
  });

  it('priority shorthands', () => {
    expect(parse('A !1').priority).toBe('urgent');
    expect(parse('A !4').priority).toBe('low');
    expect(parse('A !med').priority).toBe('medium');
  });

  it('category matches case-insensitively and ignores unknown tags', () => {
    expect(parse('Run #health')).toMatchObject({ category: 'Health', title: 'Run' });
    expect(parse('Ship #v2 build')).toMatchObject({ category: null, title: 'Ship #v2 build' });
  });

  it('rejects impossible values and keeps them in the title', () => {
    expect(parse('Task 13pm').time).toBe('');
    expect(parse('Task feb 31').date).toBeNull();
  });
});
