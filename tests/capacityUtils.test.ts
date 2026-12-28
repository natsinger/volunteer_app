// How many shifts a volunteer can take in a month, and why it is 0 when it is.
import { describe, expect, it } from 'vitest';
import { explainCapacity, formatCapacity } from '../lib/capacityUtils';
import { makeShift, makeVolunteer } from './fixtures';

// January 2027: Tuesdays 5, 12, 19, 26 (morning and evening at Hatachana), Friday 1
const january = [
  ...['05', '12', '19', '26'].flatMap(d => [
    makeShift(`am${d}`, `2027-01-${d}`, { shiftSlot: 'morning' }),
    makeShift(`pm${d}`, `2027-01-${d}`, { shiftSlot: 'evening', startTime: '17:30', endTime: '20:30' }),
  ]),
  makeShift('fri', '2027-01-01', { shiftSlot: 'closing', startTime: '11:00' }),
];

describe('explainCapacity', () => {
  it('counts a once-a-month Tuesday-evening volunteer as able to take 1', () => {
    const v = makeVolunteer('roei', { frequency: 'ONCE_A_MONTH', preferredLocation: 'HATACHANA', preferredDays: ['2_evening'] });
    expect(explainCapacity(v, january)).toEqual({ capacity: 1, frequencyCapacity: 1, reason: null });
  });

  it('gives one per eligible week to a once-a-week volunteer', () => {
    const v = makeVolunteer('w', { preferredDays: ['2_morning'] });
    expect(explainCapacity(v, january).capacity).toBe(4);
  });

  it('says why the capacity is 0', () => {
    expect(explainCapacity(makeVolunteer('a', { preferredDays: [] }), january).reason).toBe('no_days');
    expect(explainCapacity(makeVolunteer('b', { frequency: '' }), january).reason).toBe('no_frequency');
    expect(explainCapacity(makeVolunteer('c', { preferredDays: ['3'] }), january).reason).toBe('no_matching_shifts');
    const away = makeVolunteer('d', { preferredDays: ['2_evening'], blackoutDates: ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'] });
    expect(explainCapacity(away, january).reason).toBe('dates_blocked');
  });
});

describe('formatCapacity', () => {
  it('reads as assigned of capacity, or explains a 0', () => {
    expect(formatCapacity(1, { capacity: 1, frequencyCapacity: 1, reason: null })).toBe('1 of 1 shift');
    expect(formatCapacity(0, { capacity: 4, frequencyCapacity: 4, reason: null })).toBe('0 of 4 shifts');
    expect(formatCapacity(1, { capacity: 0, frequencyCapacity: 1, reason: 'no_days' })).toBe('1 assigned · can take 0 (no days chosen)');
  });
});
