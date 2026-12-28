// When the database may replace the schedule on the admin's screen.
import { describe, expect, it } from 'vitest';
import { buildMonthShifts, getMonthShiftIds, shouldLoadFromDatabase, templatesLookUnreadable } from '../lib/scheduleState';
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

describe('buildMonthShifts', () => {
  const stored = [
    makeShift('db1', '2027-01-05', { recurringShiftId: 'rs1' }),
    makeShift('db2', '2027-01-12', { recurringShiftId: 'rs1' }),
    makeShift('feb', '2027-02-02', { recurringShiftId: 'rs1' }),
  ];

  it('falls back to the stored shifts of the month when no template could be read', () => {
    expect(buildMonthShifts([], stored, 2027, 1).map(s => s.id)).toEqual(['db1', 'db2']);
  });

  it('does not duplicate a stored shift a template already produced', () => {
    const fromTemplate = [stored[0], makeShift('generated-rs1-2027-01-12', '2027-01-12', { recurringShiftId: 'rs1' })];
    expect(buildMonthShifts(fromTemplate, stored, 2027, 1).map(s => s.id)).toEqual(['db1', 'generated-rs1-2027-01-12']);
  });
});

describe('templatesLookUnreadable', () => {
  it('flags stored shifts that point at templates when no template was read', () => {
    expect(templatesLookUnreadable(0, [makeShift('a', '2027-01-05', { recurringShiftId: 'rs1' })])).toBe(true);
    expect(templatesLookUnreadable(9, [makeShift('a', '2027-01-05', { recurringShiftId: 'rs1' })])).toBe(false);
    expect(templatesLookUnreadable(0, [makeShift('a', '2027-01-05')])).toBe(false);
  });
});
