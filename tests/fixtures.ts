// Synthetic test data: no real volunteers.
import { Shift, Volunteer } from '../types';

export const makeVolunteer = (id: string, overrides: Partial<Volunteer> = {}): Volunteer => ({
  id,
  name: id,
  email: `${id}@example.com`,
  phone: '0500000000',
  role: 'NOVICE',
  skillLevel: 2,
  frequency: 'ONCE_A_WEEK',
  preferredLocation: 'BOTH',
  skills: [],
  preferredDays: ['0', '1', '2_morning', '2_evening', '3', '4', '5_opening', '5_closing', '6'],
  blackoutDates: [],
  onlyDates: [],
  availabilityStatus: 'Active',
  ...overrides,
});

export const makeShift = (id: string, date: string, overrides: Partial<Shift> = {}): Shift => ({
  id,
  title: 'Morning shift',
  date,
  startTime: '09:00',
  endTime: '12:00',
  location: 'HATACHANA',
  requiredSkills: [],
  status: 'Open',
  ...overrides,
});
