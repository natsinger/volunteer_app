// All shifts must load, not just the first 1000 the API returns per request.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ supabase: null as unknown as ReturnType<typeof import('./supabaseMock').createSupabaseMock> }));
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('./supabaseMock');
  mock.supabase = createSupabaseMock();
  return { supabase: mock.supabase.client };
});

import { loadAllShifts, SHIFT_PAGE_SIZE } from '../services/shiftService';

const row = (i: number) => ({ id: `s${i}`, title: 't', date: '2027-01-05', start_time: '09:00', end_time: '12:00', location: 'HATACHANA', required_skills: [], status: 'Open' });

beforeEach(() => mock.supabase.reset());

describe('loadAllShifts', () => {
  it('reads page after page until a short page', async () => {
    mock.supabase.queue('shifts',
      { data: Array.from({ length: SHIFT_PAGE_SIZE }, (_, i) => row(i)), error: null },
      { data: Array.from({ length: 62 }, (_, i) => row(SHIFT_PAGE_SIZE + i)), error: null }
    );
    const shifts = await loadAllShifts();
    expect(shifts).toHaveLength(1062);
    expect(mock.supabase.calls.filter(c => c.table === 'shifts').map(c => c.ops.includes('range'))).toEqual([true, true]);
  });

  it('passes a database error through', async () => {
    mock.supabase.queue('shifts', { data: null, error: { message: 'boom' } });
    await expect(loadAllShifts()).rejects.toEqual({ message: 'boom' });
  });
});
