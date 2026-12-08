// Pure rules for the admin Auto-Schedule screen: which assignments belong to a
// month, and when the live database copy may replace what is on screen.
// Kept out of AdminDashboard.tsx so they can be unit-tested.
import { Shift } from '../types';

export interface Assignment {
  shiftId: string;
  volunteerId: string;
}

/** IDs of the shifts dated in the given month (month is 1-12). */
export const getMonthShiftIds = (shifts: Shift[], year: number, month: number): string[] => {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return shifts.filter(s => s.date.startsWith(prefix)).map(s => s.id);
};

/**
 * May the database's assignments for this month replace the ones on screen?
 *
 * No when an unpublished draft for this month is on screen (freshly generated,
 * edited, restored, or loaded from history): those edits exist only in the
 * browser, and replacing them is how an admin's removals and additions used
 * to vanish. Yes when what is on screen is already the published schedule,
 * or when nothing on screen belongs to this month.
 */
export const shouldLoadFromDatabase = (params: {
  draftRestored: boolean;
  published: boolean;
  onScreen: Assignment[];
  monthShiftIds: string[];
}): boolean => {
  if (params.draftRestored) return false;
  if (params.published) return true;
  const monthIds = new Set(params.monthShiftIds);
  return !params.onScreen.some(a => monthIds.has(a.shiftId));
};
