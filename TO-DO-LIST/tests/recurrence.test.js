import { describe, expect, it } from 'vitest';
import { nextOccurrence } from '../src/utils/recurrence';

describe('nextOccurrence', () => {
  const today = '2026-12-16'; // Wednesday

  it('daily / weekly', () => {
    expect(nextOccurrence('2026-12-16', 'daily', today)).toBe('2026-12-17');
    expect(nextOccurrence('2026-12-16', 'weekly', today)).toBe('2026-12-23');
  });

  it('weekdays skips the weekend', () => {
    expect(nextOccurrence('2026-12-18', 'weekdays', '2026-12-18')).toBe('2026-12-21'); // Fri → Mon
  });

  it('monthly clamps to the end of shorter months', () => {
    expect(nextOccurrence('2027-01-31', 'monthly', '2027-01-31')).toBe('2027-02-28');
    expect(nextOccurrence('2027-12-15', 'monthly', '2027-12-15')).toBe('2028-01-15');
  });

  it('skips past dates when an old repeat is completed', () => {
    expect(nextOccurrence('2026-12-01', 'daily', today)).toBe('2026-12-16');
    expect(nextOccurrence('2026-12-07', 'weekly', today)).toBe('2026-12-21'); // Mondays
  });

  it('none returns null', () => {
    expect(nextOccurrence('2026-12-16', 'none', today)).toBeNull();
  });
});
