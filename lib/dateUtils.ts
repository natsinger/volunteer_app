/**
 * Date formatting utilities for consistent date display across the app
 */

/**
 * Format a date string from YYYY-MM-DD to DD/MM/YYYY
 * @param dateStr - Date in YYYY-MM-DD format
 * @returns Date in DD/MM/YYYY format
 */
export const formatDateDDMMYYYY = (dateStr: string): string => {
  if (!dateStr) return '';

  // Handle both YYYY-MM-DD and Date objects
  const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;

  // Get day, month, year
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
};

/**
 * Format a Date object or ISO string to DD/MM/YYYY HH:MM
 * @param date - Date object or ISO string
 * @returns Date in DD/MM/YYYY HH:MM format
 */
export const formatDateTimeDDMMYYYY = (date: Date | string): string => {
  if (!date) return '';

  const d = typeof date === 'string' ? new Date(date) : date;

  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');

  return `${day}/${month}/${year} ${hours}:${minutes}`;
};

/**
 * Format month and year for display (e.g., "January 2025")
 * @param month - Month number (1-12)
 * @param year - Full year (e.g., 2025)
 * @returns Formatted month and year
 */
export const formatMonthYear = (month: number, year: number): string => {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

/**
 * Today's date in YYYY-MM-DD (local time).
 * Minimum selectable date for admins editing availability: current-month
 * changes are legitimate (the schedule gets adjusted mid-month).
 */
export const getTodayStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * First day of next month in YYYY-MM-DD (local time).
 * Minimum selectable date for volunteers: they plan the upcoming month.
 */
export const getFirstOfNextMonthStr = (): string => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
};

/**
 * Add a date, or every date in a start..end range, to a sorted YYYY-MM-DD list.
 * Shared by the "can't come" / "can come" date pickers on both dashboards, for
 * the Add button and for Save (which also commits a date that was picked but
 * never added). Day stepping is done in UTC, so a range never shifts by a day
 * around a clock change. An empty `start` returns the list unchanged.
 */
export const addDatesToList = (existing: string[], start: string, end: string = ''): string[] => {
  if (!start) return existing;
  const picked: string[] = [];
  if (end && end >= start) {
    const cursor = new Date(`${start}T00:00:00Z`);
    const last = new Date(`${end}T00:00:00Z`);
    while (cursor <= last) {
      picked.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  } else {
    picked.push(start);
  }
  return [...new Set([...existing, ...picked])].sort();
};

/**
 * First day of a month and first day of the next one, as YYYY-MM-DD, for
 * "date >= start and date < end" queries. Month is 1-12.
 */
export const getMonthBounds = (year: number, month: number): { start: string; end: string } => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return { start: `${year}-${pad(month)}-01`, end: `${nextYear}-${pad(nextMonth)}-01` };
};
