// When the database may replace the schedule on the admin's screen.
import { describe, expect, it } from 'vitest';
import { getMonthShiftIds, shouldLoadFromDatabase } from '../lib/scheduleState';
import { makeShift } from './fixtures';

describe('getMonthShiftIds', () => {
  it('returns only the shifts of the requested month', () => {
    const shifts = [makeShift('a', '2026-11-30'), makeShift('b', '2026-12-01'), makeShift('c', '2026-12-31'), makeShift('d', '2027-01-01')];
    expect(getMonthShiftIds(shifts, 2026, 12)).toEqual(['b', 'c']);
  });
});

describe('shouldLoadFromDatabase', () => {
  const month = ['s1', 's2'];

  it('never replaces a restored draft', () => {
    expect(shouldLoadFromDatabase({ draftRestored: true, published: false, onScreen: [], monthShiftIds: month })).toBe(false);
  });

  it('never replaces unpublished edits for this month', () => {
    expect(shouldLoadFromDatabase({
      draftRestored: false, published: false, onScreen: [{ shiftId: 's1', volunteerId: 'v' }], monthShiftIds: month,
    })).toBe(false);
  });

  it('refreshes a published schedule from the database', () => {
    expect(shouldLoadFromDatabase({
      draftRestored: false, published: true, onScreen: [{ shiftId: 's1', volunteerId: 'v' }], monthShiftIds: month,
    })).toBe(true);
  });

  it('loads when nothing on screen belongs to this month', () => {
    expect(shouldLoadFromDatabase({
      draftRestored: false, published: false, onScreen: [{ shiftId: 'other', volunteerId: 'v' }], monthShiftIds: month,
    })).toBe(true);
  });
});
