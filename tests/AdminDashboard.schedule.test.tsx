// @vitest-environment jsdom
// Admin Auto-Schedule flows, clicked through the real screen with the
// database replaced by mocks: removing a volunteer, saving to history and
// loading from history.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Shift, Volunteer } from '../types';
import { makeShift, makeVolunteer } from './fixtures';

const m = vi.hoisted(() => ({
  supabase: null as unknown as ReturnType<typeof import('./supabaseMock').createSupabaseMock>,
  assignments: {
    getShiftAssignments: vi.fn(),
    removeVolunteerFromShift: vi.fn(),
    addVolunteerToShift: vi.fn(),
    applyScheduleAssignments: vi.fn(),
    clearMonthAssignments: vi.fn(),
    hasActiveSession: vi.fn(),
    getPendingSwitchRequests: vi.fn(async () => []),
    getAllSwitchRequests: vi.fn(async () => []),
  },
  history: {
    saveSchedule: vi.fn(),
    updateSchedule: vi.fn(),
    loadSavedSchedules: vi.fn(),
    loadScheduleAssignments: vi.fn(),
    deleteSchedule: vi.fn(),
    getLatestScheduleForMonth: vi.fn(),
    unpublishPreviousSchedules: vi.fn(),
  },
}));

vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('./supabaseMock');
  m.supabase = createSupabaseMock();
  return { supabase: m.supabase.client };
});
vi.mock('../services/shiftAssignmentService', () => m.assignments);
vi.mock('../services/scheduleHistoryService', () => m.history);
vi.mock('../services/userApprovalService', () => ({
  getPendingUsers: vi.fn(async () => []),
  approveUserAsAdmin: vi.fn(), approveUserAsVolunteer: vi.fn(), rejectPendingUser: vi.fn(),
}));
vi.mock('../services/reminderService', () => ({ sendPreferenceReminders: vi.fn() }));
vi.mock('../services/availabilityConfirmationService', () => ({ getConfirmationsForMonth: vi.fn(async () => []) }));
vi.mock('../services/eventService', () => ({
  loadAllEvents: vi.fn(async () => ({ success: true, events: [] })),
  createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn(), publishEvent: vi.fn(), unpublishEvent: vi.fn(),
  getEventAttendances: vi.fn(async () => ({ success: true, attendances: [] })),
}));
vi.mock('../services/emailNotificationService', () => ({
  notifySchedulePublished: vi.fn(async () => ({ success: true, sent: 0 })),
  notifyEventPublished: vi.fn(),
}));

import AdminDashboard from '../components/AdminDashboard';
import { mapVolunteerToDB } from '../lib/mappers';

const alice = makeVolunteer('v-alice', { name: 'Alice' });
const bob = makeVolunteer('v-bob', { name: 'Bob' });
const volunteers: Volunteer[] = [alice, bob];
// The admin calendar lists shifts generated from recurring templates, so the
// test shift is the stored occurrence of a Monday template; the template's
// other December Mondays are marked deleted to leave exactly one shift.
const shift = makeShift('sh1', '2026-12-07', { recurringShiftId: 'rs1' });
const recurringRow = {
  id: 'rs1', title: 'Morning shift', day_of_week: 1, start_time: '09:00', end_time: '12:00',
  location: 'HATACHANA', required_skills: [], required_volunteers: 3, is_active: true, shift_slot: null,
};
const deletedRows = ['2026-12-14', '2026-12-21', '2026-12-28'].map((d, i) => ({
  id: `del${i}`, recurring_shift_id: 'rs1', deleted_date: d,
}));
const both = [{ shiftId: 'sh1', volunteerId: 'v-alice' }, { shiftId: 'sh1', volunteerId: 'v-bob' }];

const Harness: React.FC<{ shifts: Shift[]; vols?: Volunteer[] }> = ({ shifts, vols: initialVols = volunteers }) => {
  const [vols, setVols] = React.useState(initialVols);
  const [s, setS] = React.useState(shifts);
  React.useEffect(() => setS(shifts), [shifts]);
  return <AdminDashboard volunteers={vols} shifts={s} setVolunteers={setVols} setShifts={setS} />;
};

let alertSpy: ReturnType<typeof vi.spyOn>;
let confirmSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // Only the clock is faked (so "next month" is December 2026); timers stay real
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-25T10:00:00Z'));
  localStorage.clear();
  m.supabase.reset();
  m.supabase.setTable('volunteers', volunteers.map(v => ({ ...mapVolunteerToDB(v), id: v.id })));
  m.supabase.setTable('recurring_shifts', [recurringRow]);
  m.supabase.setTable('deleted_shift_occurrences', deletedRows);
  Object.values(m.assignments).forEach(f => f.mockReset());
  Object.values(m.history).forEach(f => f.mockReset());
  m.assignments.hasActiveSession.mockResolvedValue(true);
  m.assignments.getAllSwitchRequests.mockResolvedValue([]);
  m.assignments.getShiftAssignments.mockResolvedValue([]);
  m.assignments.clearMonthAssignments.mockResolvedValue({ success: true, deletedCount: 0 });
  m.assignments.applyScheduleAssignments.mockResolvedValue({ success: true });
  m.history.loadSavedSchedules.mockResolvedValue({ success: true, schedules: [] });
  m.history.unpublishPreviousSchedules.mockResolvedValue({ success: true, unpublishedCount: 0 });
  m.history.saveSchedule.mockResolvedValue({ success: true, scheduleId: 'new' });
  alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
  confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const openAutoSchedule = () => fireEvent.click(screen.getAllByText('Auto-Schedule')[0]);
const openShift = async () => {
  fireEvent.click(await screen.findByText('09:00'));
  return screen.getByRole('heading', { name: 'Morning shift' }).closest('.fixed') as HTMLElement;
};
const teamIn = (modal: HTMLElement) => within(modal).queryAllByTitle('Remove from shift').length;

describe('published schedule', () => {
  beforeEach(() => {
    m.assignments.getShiftAssignments.mockResolvedValue(both.map((a, i) => ({ id: `a${i}`, status: 'assigned', ...a })));
  });

  it('removes the volunteer in the database and keeps them off the screen', async () => {
    m.assignments.removeVolunteerFromShift.mockResolvedValue({ success: true });
    render(<Harness shifts={[shift]} />);
    openAutoSchedule();
    expect((await screen.findByTestId('schedule-status')).textContent).toMatch(/Published/);

    const modal = await openShift();
    expect(teamIn(modal)).toBe(2);
    fireEvent.click(within(modal).getAllByTitle('Remove from shift')[0]);

    await waitFor(() => expect(m.assignments.removeVolunteerFromShift).toHaveBeenCalledWith('sh1', 'v-alice'));
    await waitFor(() => expect(teamIn(modal)).toBe(1));
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('puts the volunteer back and says so when the database refused the removal', async () => {
    m.assignments.removeVolunteerFromShift.mockResolvedValue({ success: false, error: 'The database refused the removal' });
    render(<Harness shifts={[shift]} />);
    openAutoSchedule();
    const modal = await openShift();
    fireEvent.click(within(modal).getAllByTitle('Remove from shift')[0]);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/NOT removed/)));
    expect(teamIn(modal)).toBe(2);
  });

  it('does not pretend to remove anyone when the login has expired', async () => {
    m.assignments.hasActiveSession.mockResolvedValue(false);
    render(<Harness shifts={[shift]} />);
    openAutoSchedule();
    const modal = await openShift();
    fireEvent.click(within(modal).getAllByTitle('Remove from shift')[0]);

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/login has expired/)));
    expect(m.assignments.removeVolunteerFromShift).not.toHaveBeenCalled();
    expect(teamIn(modal)).toBe(2);
  });

  it('loads the live schedule, not the stale saved copy, when opened from history', async () => {
    // Live: only Bob (Alice was removed after publishing). Saved copy: both.
    m.assignments.getShiftAssignments.mockResolvedValue([{ id: 'a1', status: 'assigned', ...both[1] }]);
    m.history.loadSavedSchedules.mockResolvedValue({ success: true, schedules: [
      { id: 'pub', name: 'December published', targetMonth: 12, targetYear: 2026, createdAt: '2026-11-30T06:36:50Z', isPublished: true },
    ] });
    m.history.loadScheduleAssignments.mockResolvedValue({ success: true, assignments: both });

    render(<Harness shifts={[shift]} />);
    openAutoSchedule();
    fireEvent.click(await screen.findByText('View History'));
    const history = screen.getByText('December published').closest('.fixed') as HTMLElement;
    fireEvent.click(within(history).getByText('Load'));

    const modal = await openShift();
    expect(teamIn(modal)).toBe(1);
    const assignedRow = within(modal).getByTitle('Remove from shift').parentElement as HTMLElement;
    expect(assignedRow.textContent).toContain('Bob');
    expect(assignedRow.textContent).not.toContain('Alice');
    expect(m.history.loadScheduleAssignments).not.toHaveBeenCalled();
  });
});

describe('draft schedule', () => {
  const draftHistory = {
    success: true,
    schedules: [{ id: 'draft', name: 'December draft', targetMonth: 12, targetYear: 2026, createdAt: '2026-11-24T10:00:00Z', isPublished: false }],
  };

  const loadDraftAndRemoveAlice = async () => {
    m.history.loadSavedSchedules.mockResolvedValue(draftHistory);
    m.history.loadScheduleAssignments.mockResolvedValue({ success: true, assignments: both });
    const view = render(<Harness shifts={[shift]} />);
    openAutoSchedule();
    fireEvent.click(await screen.findByText('Load'));
    expect((await screen.findByTestId('schedule-status')).textContent).toMatch(/Draft/);

    const modal = await openShift();
    fireEvent.click(within(modal).getAllByTitle('Remove from shift')[0]);
    await waitFor(() => expect(teamIn(modal)).toBe(1));
    fireEvent.click(within(modal).getAllByRole('button')[0]); // close
    return view;
  };

  it('keeps draft edits on screen when the database is reloaded', async () => {
    const view = await loadDraftAndRemoveAlice();
    // The live table has a stale copy with Alice; a shifts refresh triggers a reload
    m.assignments.getShiftAssignments.mockResolvedValue(both.map((a, i) => ({ id: `a${i}`, status: 'assigned', ...a })));
    view.rerender(<Harness shifts={[{ ...shift }]} />);
    await new Promise(r => setTimeout(r, 50));

    expect(screen.getByTestId('schedule-status').textContent).toMatch(/Draft/);
    const modal = await openShift();
    expect(teamIn(modal)).toBe(1);
    expect(m.assignments.removeVolunteerFromShift).not.toHaveBeenCalled();
  });

  it('Save to History saves the edited draft and, when confirmed, publishes it', async () => {
    await loadDraftAndRemoveAlice();
    fireEvent.click(screen.getByText('Save to History'));
    fireEvent.change(screen.getByPlaceholderText('Schedule for 12/2026'), { target: { value: 'December v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Schedule' }));

    await waitFor(() => expect(m.history.saveSchedule).toHaveBeenCalled());
    expect(m.history.saveSchedule.mock.calls[0]).toEqual(['December v2', 12, 2026, [both[1]], '', false]);
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringMatching(/DRAFT/));

    await waitFor(() => expect(m.assignments.applyScheduleAssignments).toHaveBeenCalledWith([both[1]]));
    await waitFor(() => expect(screen.getByTestId('schedule-status').textContent).toMatch(/Published/));
  });

  it('Save to History keeps it a draft when publishing is declined', async () => {
    await loadDraftAndRemoveAlice();
    confirmSpy.mockImplementation((msg?: string) => !String(msg).includes('DRAFT'));
    fireEvent.click(screen.getByText('Save to History'));
    fireEvent.change(screen.getByPlaceholderText('Schedule for 12/2026'), { target: { value: 'December v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Schedule' }));

    await waitFor(() => expect(m.history.saveSchedule).toHaveBeenCalled());
    await new Promise(r => setTimeout(r, 20));
    expect(m.assignments.applyScheduleAssignments).not.toHaveBeenCalled();
    expect(screen.getByTestId('schedule-status').textContent).toMatch(/Draft/);
  });

  it('refuses to save when the login has expired', async () => {
    await loadDraftAndRemoveAlice();
    m.assignments.hasActiveSession.mockResolvedValue(false);
    fireEvent.click(screen.getByText('Save to History'));
    fireEvent.change(screen.getByPlaceholderText('Schedule for 12/2026'), { target: { value: 'December v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Schedule' }));

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/login has expired/)));
    expect(m.history.saveSchedule).not.toHaveBeenCalled();
  });
});


describe('availability and Friday slots on the admin screen', () => {
  // Friday 4 December: one opening and one closing shift at Hatachana
  const fridayTemplates = [
    { ...recurringRow, id: 'rsO', title: 'Friday opening', day_of_week: 5, start_time: '09:00', end_time: '12:00', shift_slot: 'opening' },
    { ...recurringRow, id: 'rsC', title: 'Friday closing', day_of_week: 5, start_time: '11:00', end_time: '14:00', shift_slot: 'closing' },
  ];
  const otherFridays = ['2026-12-11', '2026-12-18', '2026-12-25'].flatMap((d, i) => [
    { id: `dO${i}`, recurring_shift_id: 'rsO', deleted_date: d },
    { id: `dC${i}`, recurring_shift_id: 'rsC', deleted_date: d },
  ]);
  const opening = makeShift('fO', '2026-12-04', { recurringShiftId: 'rsO', title: 'Friday opening', shiftSlot: 'opening' });
  const closing = makeShift('fC', '2026-12-04', { recurringShiftId: 'rsC', title: 'Friday closing', startTime: '11:00', endTime: '14:00', shiftSlot: 'closing' });
  // Alice opens on Fridays; she is (wrongly) on the closing shift
  const openerAlice = { ...alice, preferredDays: ['5_opening'] };

  const setUpFriday = () => {
    m.supabase.setTable('recurring_shifts', fridayTemplates);
    m.supabase.setTable('deleted_shift_occurrences', otherFridays);
    m.supabase.setTable('volunteers', [openerAlice, bob].map(v => ({ ...mapVolunteerToDB(v), id: v.id })));
    m.assignments.getShiftAssignments.mockResolvedValue([{ id: 'a', status: 'assigned', shiftId: 'fC', volunteerId: 'v-alice' }]);
  };

  it('labels Friday shifts Opening and Closing in the calendar and the shift details', async () => {
    setUpFriday();
    render(<Harness shifts={[opening, closing]} vols={[openerAlice, bob]} />);
    openAutoSchedule();
    await screen.findByTestId('schedule-status');
    const labels = (await screen.findAllByTestId('shift-slot')).map(el => el.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Opening', 'Closing']));

    fireEvent.click(screen.getByText('11:00'));
    const heading = screen.getByRole('heading', { name: /Friday closing/ });
    expect(heading.textContent).toContain('Closing');
  });

  it('flags a volunteer placed on a Friday slot they did not choose', async () => {
    setUpFriday();
    render(<Harness shifts={[opening, closing]} vols={[openerAlice, bob]} />);
    openAutoSchedule();
    await screen.findByTestId('schedule-status');
    expect(document.body.textContent).toMatch(/don't match the volunteer's availability/);

    fireEvent.click(screen.getByText('11:00'));
    const modal = screen.getByRole('heading', { name: /Friday closing/ }).closest('.fixed') as HTMLElement;
    expect(within(modal).getByTestId('assigned-issues').textContent).toBe('Not a day they chose');
  });

  it('still loads shifts and real capacities when the weekly templates cannot be read', async () => {
    m.supabase.setTable('recurring_shifts', []);
    m.assignments.getShiftAssignments.mockResolvedValue(both.map((a, i) => ({ id: `a${i}`, status: 'assigned', ...a })));
    render(<Harness shifts={[shift]} />);
    openAutoSchedule();

    expect(await screen.findByTestId('templates-unreadable')).toBeTruthy();
    expect((await screen.findByTestId('schedule-status')).textContent).toMatch(/Published/);
    const modal = await openShift();
    expect(within(modal).getAllByText(/1 of 1 shift$/).length).toBe(2);
  });

  it('refuses a Friday template without Opening or Closing', async () => {
    render(<Harness shifts={[shift]} />);
    fireEvent.click(screen.getAllByText('Shifts')[0]);
    fireEvent.change(screen.getByPlaceholderText('e.g., Monday Morning Shift'), { target: { value: 'Friday shift' } });
    const daySelect = screen.getByDisplayValue('Monday');
    fireEvent.change(daySelect, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Recurring Shift' }));
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/Opening or the Closing/)));
    expect(m.supabase.calls.some(c => c.table === 'recurring_shifts' && c.ops.includes('insert'))).toBe(false);
  });
});
