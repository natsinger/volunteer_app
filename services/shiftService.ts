// Loads every stored shift. The Supabase API returns at most 1000 rows per
// request and the project already holds more shifts than that, so a single
// request silently dropped the latest ones; this reads page by page.
import { supabase } from '../lib/supabase';
import { mapShiftFromDB } from '../lib/mappers';
import { Shift } from '../types';

export const SHIFT_PAGE_SIZE = 1000;

export const loadAllShifts = async (): Promise<Shift[]> => {
  const rows: unknown[] = [];
  for (let from = 0; ; from += SHIFT_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('shifts')
      .select('*')
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + SHIFT_PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < SHIFT_PAGE_SIZE) break;
  }
  return rows.map(row => mapShiftFromDB(row as Parameters<typeof mapShiftFromDB>[0]));
};
