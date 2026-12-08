// Date list and month boundary helpers.
import { describe, expect, it } from 'vitest';
import { addDatesToList, getMonthBounds } from '../lib/dateUtils';

describe('addDatesToList', () => {
  it('keeps the list when no date was picked', () => {
    expect(addDatesToList(['2027-01-05'], '')).toEqual(['2027-01-05']);
  });

  it('adds one date, sorted and without duplicates', () => {
    expect(addDatesToList(['2027-01-05'], '2027-01-03')).toEqual(['2027-01-03', '2027-01-05']);
    expect(addDatesToList(['2027-01-05'], '2027-01-05')).toEqual(['2027-01-05']);
  });

  it('adds every day of a range across a month end and a clock change', () => {
    expect(addDatesToList([], '2027-01-30', '2027-02-02')).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
    expect(addDatesToList([], '2027-03-25', '2027-03-27')).toEqual(['2027-03-25', '2027-03-26', '2027-03-27']);
  });

  it('treats an end date before the start as a single date', () => {
    expect(addDatesToList([], '2027-01-10', '2027-01-08')).toEqual(['2027-01-10']);
  });
});

describe('getMonthBounds', () => {
  it('returns the first of the month and of the next month', () => {
    expect(getMonthBounds(2026, 12)).toEqual({ start: '2026-12-01', end: '2027-01-01' });
    expect(getMonthBounds(2027, 2)).toEqual({ start: '2027-02-01', end: '2027-03-01' });
  });
});
