// Eligibility rules and the publish-time conflict check.
import { describe, expect, it } from 'vitest';
import { findAvailabilityConflicts, getEligibilityIssues, getShiftSlotInfo } from '../lib/availabilityUtils';
import { makeShift, makeVolunteer } from './fixtures';

describe('getEligibilityIssues', () => {
  it('blocks a volunteer on a date they marked unavailable', () => {
    const v = makeVolunteer('a', { blackoutDates: ['2026-12-07'] });
    expect(getEligibilityIssues(v, makeShift('s', '2026-12-07'))).toContain('blackout');
  });

  it('blocks a blocked date even when it is also listed as an allowed date', () => {
    const v = makeVolunteer('a', { blackoutDates: ['2026-12-07'], onlyDates: ['2026-12-07'] });
    expect(getEligibilityIssues(v, makeShift('s', '2026-12-07'))).toContain('blackout');
  });

  it('limits a month to the listed dates only in that month', () => {
    const v = makeVolunteer('a', { onlyDates: ['2026-12-14'] });
    expect(getEligibilityIssues(v, makeShift('s', '2026-12-07'))).toContain('not_in_only_dates');
    expect(getEligibilityIssues(v, makeShift('s', '2026-12-14'))).toEqual([]);
    expect(getEligibilityIssues(v, makeShift('s', '2027-01-04'))).toEqual([]);
  });
});

describe('findAvailabilityConflicts', () => {
  const volunteers = [
    makeVolunteer('a', { blackoutDates: ['2026-12-04', '2026-11-30'] }),
    makeVolunteer('b', { onlyDates: ['2026-12-14'] }),
    makeVolunteer('c'),
  ];
  const shifts = ['2026-11-30', '2026-12-04', '2026-12-06', '2026-12-07', '2026-12-14'].map((d, i) => makeShift(`s${i}`, d));

  it('reports blocked and not-allowed dates from the given day on', () => {
    const conflicts = findAvailabilityConflicts(
      [
        { shiftId: 's0', volunteerId: 'a' }, // past
        { shiftId: 's1', volunteerId: 'a' }, // blocked
        { shiftId: 's2', volunteerId: 'b' }, // not an allowed date
        { shiftId: 's4', volunteerId: 'b' }, // allowed date
        { shiftId: 's3', volunteerId: 'c' }, // fine
        { shiftId: 's3', volunteerId: 'deleted' },
      ],
      volunteers,
      shifts,
      '2026-12-02'
    );
    expect(conflicts.map(c => `${c.date}:${c.volunteerId}:${c.issues.join('+')}`)).toEqual([
      '2026-12-04:a:blackout',
      '2026-12-06:b:not_in_only_dates',
    ]);
  });

  it('also reports a day, Friday slot or location the volunteer did not choose', () => {
    const closer = makeVolunteer('closer', { preferredDays: ['5_closing'], preferredLocation: 'HATACHANA' });
    const tuesday = makeVolunteer('tue', { preferredDays: ['2_evening'], preferredLocation: 'DIZENGOFF' });
    const fridayOpening = makeShift('fo', '2027-01-01', { shiftSlot: 'opening' });
    const fridayClosing = makeShift('fc', '2027-01-01', { shiftSlot: 'closing', startTime: '11:00' });
    const tuesdayEvening = makeShift('te', '2027-01-05', { shiftSlot: 'evening', startTime: '17:30', location: 'HATACHANA' });
    const conflicts = findAvailabilityConflicts(
      [
        { shiftId: 'fo', volunteerId: 'closer' },
        { shiftId: 'fc', volunteerId: 'closer' },
        { shiftId: 'te', volunteerId: 'tue' },
      ],
      [closer, tuesday],
      [fridayOpening, fridayClosing, tuesdayEvening]
    );
    expect(conflicts.map(c => `${c.shiftId}:${c.issues.join('+')}`)).toEqual(['fo:day', 'te:location']);
  });
});

describe('getShiftSlotInfo', () => {
  it('labels Friday and Tuesday shifts by their slot tag', () => {
    expect(getShiftSlotInfo(makeShift('a', '2027-01-01', { shiftSlot: 'opening' }))).toEqual({ label: 'Opening', inferred: false });
    expect(getShiftSlotInfo(makeShift('b', '2027-01-01', { shiftSlot: 'closing', startTime: '11:00' }))).toEqual({ label: 'Closing', inferred: false });
    expect(getShiftSlotInfo(makeShift('c', '2027-01-05', { shiftSlot: 'evening', startTime: '17:30' }))).toEqual({ label: 'Evening', inferred: false });
  });

  it('marks an untagged split-day shift as guessed from its start time', () => {
    expect(getShiftSlotInfo(makeShift('d', '2027-01-01', { startTime: '11:00' }))).toEqual({ label: 'Opening', inferred: true });
  });

  it('returns nothing for days that are not split', () => {
    expect(getShiftSlotInfo(makeShift('e', '2027-01-04'))).toBeNull();
  });
});
