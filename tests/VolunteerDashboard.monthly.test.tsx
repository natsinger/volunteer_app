// @vitest-environment jsdom
// The volunteers' "Monthly Schedule" must show the live schedule: after the
// admin removes someone, they must no longer appear as working that shift.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeShift, makeVolunteer } from './fixtures';

const m = vi.hoisted(() => ({
  supabase: null as unknown as ReturnType<typeof import('./supabaseMock').createSupabaseMock>,
  getShiftAssignments: vi.fn(),
  loadScheduleAssignments: vi.fn(),
}));

vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('./supabaseMock');
  m.supabase = createSupabaseMock();
  return { supabase: m.supabase.client };
});
vi.mock('../services/shiftAssignmentService', () => ({
  getVolunteerAssignments: vi.fn(async () => []),
  getShiftAssignments: m.getShiftAssignments,
}));
vi.mock('../services/scheduleHistoryService', () => ({
  loadPublishedSchedules: vi.fn(async () => ({ success: true, schedules: [
    { id: 'pub', name: 'December', targetMonth: 12, targetYear: 2026, createdAt: '2026-11-30T06:36:50Z', isPublished: true },
  ] })),
  loadScheduleAssignments: m.loadScheduleAssignments,
}));
vi.mock('../services/eventService', () => ({
  loadPublishedEvents: vi.fn(async () => ({ success: true, events: [] })),
  getEventAttendances: vi.fn(async () => ({ success: true, attendances: [] })),
  toggleEventAttendance: vi.fn(),
}));
vi.mock('../services/availabilityConfirmationService', () => ({
  getSchedulingTargetMonth: () => ({ month: 1, year: 2027 }),
  getMyConfirmation: vi.fn(async () => ({ volunteerId: 'v-alice' })),
  confirmAvailability: vi.fn(),
}));

import VolunteerDashboard from '../components/VolunteerDashboard';
import { mapShiftToDB } from '../lib/mappers';

const alice = makeVolunteer('v-alice', { name: 'Alice' });
const removedFrom = makeShift('sh1', '2026-12-07');                          // Alice was removed live
const addedTo = makeShift('sh2', '2026-12-09', { startTime: '16:00', endTime: '19:00' }); // Alice was added live

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-08T10:00:00Z'));
  m.supabase.reset();
  m.supabase.setTable('shifts', [removedFrom, addedTo].map(mapShiftToDB));
  m.supabase.setTable('volunteers', []);
  m.getShiftAssignments.mockReset().mockResolvedValue([
    { id: 'a1', shiftId: 'sh1', volunteerId: 'v-bob', status: 'assigned' },
    { id: 'a2', shiftId: 'sh2', volunteerId: 'v-alice', status: 'assigned' },
  ]);
  // The frozen copy from publish time still has Alice on sh1 only
  m.loadScheduleAssignments.mockReset().mockResolvedValue({ success: true, assignments: [
    { id: 'x', scheduleId: 'pub', shiftId: 'sh1', volunteerId: 'v-alice' },
  ] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Monthly Schedule', () => {
  it('shows the live team, not the copy frozen at publish time', async () => {
    render(<VolunteerDashboard currentUser={alice} shifts={[]} updateVolunteer={vi.fn()} />);
    fireEvent.click(screen.getByText('Monthly Schedule'));

    const added = await screen.findByTitle('Morning shift - 16:00-19:00 (Your Shift)');
    expect(added).toBeTruthy();
    expect(screen.getByTitle('Morning shift - 09:00-12:00')).toBeTruthy();
    expect(screen.queryByTitle('Morning shift - 09:00-12:00 (Your Shift)')).toBeNull();
    expect(m.loadScheduleAssignments).not.toHaveBeenCalled();
    expect(m.getShiftAssignments).toHaveBeenCalledWith(['sh1', 'sh2']);
  });
});
