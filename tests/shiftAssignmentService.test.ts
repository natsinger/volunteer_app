// Removing a volunteer from a shift must report a removal the database refused.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ supabase: null as unknown as ReturnType<typeof import('./supabaseMock').createSupabaseMock> }));
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('./supabaseMock');
  mock.supabase = createSupabaseMock();
  return { supabase: mock.supabase.client };
});

import { hasActiveSession, removeVolunteerFromShift } from '../services/shiftAssignmentService';

beforeEach(() => mock.supabase.reset());

describe('removeVolunteerFromShift', () => {
  it('succeeds when the row was deleted', async () => {
    mock.supabase.queue('shift_assignments', { data: [{ id: 'row' }], error: null });
    expect(await removeVolunteerFromShift('s1', 'v1')).toEqual({ success: true });
  });

  it('fails when the database silently kept the row', async () => {
    mock.supabase.queue('shift_assignments',
      { data: [], error: null },          // delete affected nothing
      { data: [{ id: 'row' }], error: null } // ...and the row is still there
    );
    const result = await removeVolunteerFromShift('s1', 'v1');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/still assigned/);
  });

  it('succeeds as already gone when the row did not exist', async () => {
    mock.supabase.queue('shift_assignments', { data: [], error: null }, { data: [], error: null });
    expect(await removeVolunteerFromShift('s1', 'v1')).toEqual({ success: true, alreadyGone: true });
  });

  it('passes a database error through', async () => {
    mock.supabase.queue('shift_assignments', { data: null, error: { message: 'boom' } });
    expect(await removeVolunteerFromShift('s1', 'v1')).toEqual({ success: false, error: 'boom' });
  });
});

describe('hasActiveSession', () => {
  it('reflects whether someone is signed in', async () => {
    expect(await hasActiveSession()).toBe(true);
    mock.supabase.setSession(null);
    expect(await hasActiveSession()).toBe(false);
  });
});
