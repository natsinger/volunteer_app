# STATUS — volunteer_app

Living document. Update after every meaningful change.

_Last updated: 2026-12-28_

## Current State

- Production runs from `master` (Vercel, React + Vite) against Supabase project `sozdnzngunzvcrlyabnm`.
- Branch `fix/capacity-onlydates-and-blackout-sync` is pushed but **not merged**. It holds four fixes the manager's feedback doc still reports as broken (Friday opening/closing, "0 / 0" capacity label, blocked-date mismatch between screens, stale past-month blocks).
- Branch `fix/feedback-doc-small-fixes` stacks on top of it with three small fixes from the same doc (see Recent Changes), one commit each.
- Verification of `fix/feedback-doc-small-fixes` (2026-11-29): production build passes; the app starts locally and the login page loads with no console errors; `lib/phoneUtils.ts` passes 17 sample inputs. **Not verified:** the changed screens themselves, because they sit behind a real login against the production database.

### Handoff note (2026-11-29)

1. Merge order: `fix/capacity-onlydates-and-blackout-sync` into `master` first, then `fix/feedback-doc-small-fixes`.
2. After signing in locally, click through: volunteer "My Shifts" (no Switch button), first-time registration with a bad phone number, admin volunteer list with one volunteer set to Inactive.
3. Live database checked 2026-11-29 (read-only, Supabase SQL editor): migration `20261101000000` is applied; Friday recurring shifts are tagged one `opening` and one `closing`; all upcoming Friday shifts carry a slot (65 opening, 65 closing, none empty). Edge functions and cron were not checked.

### Local tooling

- Node is installed per user through `fnm` (no admin rights on this machine); Git is installed per user.
- `npx tsc --noEmit` at the repo root fails on OneDrive cloud-only files in `dist/` and `tmp/`. Use `npx tsc --noEmit -p tmp/tsconfig.check.json`, which covers app sources only.

## Recent Changes

### 2026-12-28 — Friday not split, wrong-day assignments, capacity "1/0" (branch `ccr-cbd29852-5c42x3`)

Reported by the admin with a screenshot ("Roei Levi · Expert · 1/0"). Live data checked read-only.

- **Root cause found in the database:** `recurring_shifts` and `deleted_shift_occurrences` had row-level security on and **no policies**, so every read from the app returned nothing. The admin screen then built no shifts for the month: every volunteer showed capacity 0, the published schedule never loaded, the Shifts list was empty and new recurring shifts could not be saved. The original migration created these policies; nothing in the repo drops them, and when they disappeared is unknown (after 2026-12-03, when live edits still worked). Fix: `supabase/migrations/20261228000000_restore_recurring_shift_policies.sql`. **Needs applying to the live project.**
- **Friday and Tuesday slots are correct in the data** (templates and all upcoming shifts tagged opening/closing, morning/evening), but the admin screens never showed them. New `components/admin/ShiftSlotBadge.tsx` labels them in the calendar, shift details and Shifts list (amber "?" when a shift has no tag and the slot is guessed from its start time). Creating a Tuesday or Friday template now requires choosing the slot.
- **Wrong-day assignments:** 24 of December's 128 assignments break the volunteer's day or location preference; all 24 volunteers saved their profile after being assigned (likely updating days for January). `findAvailabilityConflicts` now reports day, slot and location as well as blocked dates, so the banner, the publish check and each assigned volunteer in the shift details show them.
- **Capacity:** shown as "1 of 1 shift", and when 0 with the reason (no days chosen, no matching shifts, blocked all dates, no frequency). `explainCapacity` / `formatCapacity` in `lib/capacityUtils.ts`. The month's shifts now include stored shifts no template produced (`buildMonthShifts`), and a red warning appears if the templates cannot be read.
- **Shifts loading:** the API returns at most 1000 rows and there are 1062 shifts; `services/shiftService.ts` loads every page.
- Tests: 45 pass (`npm test`); the four new screen tests fail on the old code. Build passes; no new type errors. Not click-tested against the live database.

### 2026-12-08 — removed volunteers "still there"; Save to History neither saved nor published (branch `ccr-cbd29852-5c42x3`)

Reported by the admin. Live data checked read-only on 2026-12-08: the published December copy in history (`saved_schedule_assignments`, last written 2026-12-03 06:35 UTC) differed from the live table in 11 places (10 volunteers removed live still listed, 1 added live missing). Request logs only reach back one day, so the admin's exact clicks could not be replayed.

Causes found, each now covered by a test that fails on the old code:
- **Volunteers' "Monthly Schedule" read the copy frozen at publish time**, not the live table. `components/VolunteerDashboard.tsx` now loads the month's shifts and live `shift_assignments`.
- **Reloading from the database replaced an unpublished draft on screen** (any re-render that changed the shift list re-ran `loadExistingAssignments`), wiping the admin's removals and flipping the screen to "Published". New `lib/scheduleState.ts` (`shouldLoadFromDatabase`) keeps unpublished work.
- **Opening the published schedule from history loaded the stale copy.** It now loads the live version.
- **A removal the database silently refused was treated as success** (row-level security returns no error when, for example, the login expired). `removeVolunteerFromShift` now reads the row back; the screen puts the volunteer back and says so.
- **Writes from an expired login**: remove, add, Save to History and Apply now check the session first and say so instead of failing silently.
- **Save to History never publishes.** It now says whether the schedule is a draft and offers to publish it right away; a status line above the schedule says "Published" (edits are live) or "Draft". Saving a new copy of a published schedule unpublishes the old one, so a month never has two.

Tests: `npm test` (vitest, new). 28 tests: unit tests for eligibility, conflicts, dates, the load rule and the removal service, and screen tests that click through the admin and volunteer screens with the database mocked (`tests/`). Production build passes; no new type errors. **Not click-tested against the live database** (needs an admin login).

### 2026-12-03 — invite link failed with "Edge Function returned a non-2xx status code" (branch `ccr-cbd29852-5c42x3`)

- Cause (confirmed from the function log): `email_exists`. The volunteer already had a login account, but the function's "does this email already have an account" lookup read only the first 50 auth users (the project has 122), so it tried to create a new account.
- `supabase/functions/invite-volunteer/index.ts`: the lookup walks every page and ignores letter case; the function now checks the `admins` table (before, any signed-in volunteer could call it and get a login link for any email); login links and stack traces are no longer logged or returned. The email-invite branch was restored from the live version, which the repo copy had dropped.
- `components/InviteVolunteerModal.tsx`: shows the function's own error text instead of the generic message.
- **Deployed 2026-12-03 as version 12** through the Supabase management API (the repo copy and the live version 11 had diverged; the repo is now the source of truth). Not click-tested: the invite button must be tried once as admin. The modal change is not live until the branch is merged.
- The affected volunteer was linked by hand with SQL (owner ran it); verified linked and signed in.
- Access: this session used a Supabase personal access token saved on the personal cloud environment `volunteer-app`. The claude.ai Supabase connector is signed in to a different organization and cannot reach this project.

### 2026-12-02 — a picked date is saved even without pressing "Add" (branch `ccr-cbd29852-5c42x3`)

- Symptom: in the "Days I can't volunteer" / "Days I CAN come" pickers, a date that was picked but not confirmed with "Add" was dropped on Save, while the toast still said "Changes saved successfully".
- Fix: new `addDatesToList` in `lib/dateUtils.ts`, used by the four Add handlers and by Save in `components/VolunteerDashboard.tsx` and in the admin Edit Volunteer window (`components/AdminDashboard.tsx`). Save now includes the pending date or range, then clears the pickers.
- Side effect: ranges are stepped in UTC, which removes the one-day shift around the spring clock change that the old `toISOString()` loops could produce.
- Verified: build passes; no new type errors; `addDatesToList` checked on sample inputs in two time zones (`tmp/dates.check.ts`, git-ignored). **Not click-tested** (needs a real login).

### 2026-12-02 — volunteers scheduled on dates they blocked (branch `ccr-cbd29852-5c42x3`)

- Symptom: after the December 2026 schedule was published (2026-11-30 06:36 UTC, one "Apply to Database"), volunteers reported in WhatsApp being assigned on dates they had marked unavailable.
- Evidence (owner ran a read-only query on the live database, 2026-12-02): 9 December assignments sat on a blocked date. Four volunteers had last saved their profile on 2026-11-29, about a day before the publish, so their blocks were in the database and were ignored. One saved after the publish. One volunteer's timestamp is the 03:30 UTC monthly prune job, so it says nothing about when they saved.
- Cause: the scheduler honours blocked dates, but it ran on stale data and nothing re-checked before publishing. The admin screen loads volunteers once when the app opens; an unapplied schedule is kept as a draft in the browser and can be published days later; "Apply to Database" only checked that volunteers still exist.
- Fix:
  - `lib/availabilityUtils.ts`: new `findAvailabilityConflicts` (assignments on a blocked date, or outside a month's only-dates; weekday/location mismatches are not reported because the admin can override those on purpose).
  - `components/AdminDashboard.tsx`: `refreshVolunteers` reloads volunteers from the database before Generate, before Apply, and when the Auto-Schedule tab opens. Apply lists conflicting assignments and asks whether to remove them, publish anyway, or go back. A red banner above the schedule lists upcoming conflicts (draft, restored draft or published) with a "Remove from shift" button each.
- Verified: production build passes; no new type errors; `findAvailabilityConflicts` checked on synthetic data (`tmp/conflicts.check.ts`, git-ignored). **Not click-tested** (needs a real admin login).
- Still open for December: the 7 conflicting assignments from 2026-12-04 on are still in the database until the admin replaces them. After this change is deployed they appear in the banner.

### 2026-11-29 — publish blocked by a deleted volunteer (branch `fix/publish-with-deleted-volunteer`)

- Symptom: "Apply to Database" failed with "Cannot assign shifts to 1 invalid volunteer(s)" for December 2026. Likely the same cause as the feedback doc's "Apply to Database doesn't work".
- Cause: the saved December draft held one assignment for a volunteer deleted after the schedule was generated. `applyScheduleAssignments` rejects the whole batch when any volunteer ID is missing, and refreshing does not help because the draft is restored with the stale ID.
- Fix: `handleApplyAssignments` in `components/AdminDashboard.tsx` now detects assignments for volunteers that no longer exist, asks the admin to remove them, and publishes the rest.
- Verified: build passes. Not click-tested (needs a real admin login).
- PRs 70/71 are merged into `master`; the branch notes under Current State are historical.

### 2026-11-29 — feedback doc, small fixes (branch `fix/feedback-doc-small-fixes`)

Source: manager's feedback doc "מערכת לו"ז תחזוקה".

- **Removed volunteer self-service shift swap/drop.** Volunteers were swapping or dropping shifts instantly with no approval and then not showing up.
  - `components/VolunteerDashboard.tsx`: removed the Switch button, the swap modal, the "Shift Switch Requests" section, their state and handlers, and the helpers only they used (`isShiftUpcoming`, `canWorkShift`, `openShifts`).
  - `services/shiftAssignmentService.ts`: removed `createSwitchRequest`, `getVolunteerSwitchRequests`, `acceptSwitchRequest`, `cancelSwitchRequest`.
  - The admin "Switch Requests" tab is kept as a read-only history of past swaps.
- **Phone validation at first registration.**
  - New `lib/phoneUtils.ts` (`normalizeIsraeliPhone`): accepts Israeli mobile, VoIP and landline numbers with or without `+972`, stores them as digits with a leading 0.
  - `components/VolunteerWelcome.tsx`: blocks submit with a Hebrew error when the number is invalid; saves the normalized form.
- **Inactive volunteers sink to the bottom of the admin list.**
  - `components/AdminDashboard.tsx`: list sorts Active first, then others; non-active rows are dimmed and carry a status badge; the Edit Volunteer window gained a Status selector (Active / On Leave / Inactive). Until now the admin had no way to change status at all.

## Known Issues

- **A restored local draft looks saved.** A volunteer who closed the form without Save sees their dates again next time, with only a small English toast. Those dates are not in the database until they press Save.
- **A volunteer can still block a date after the schedule is published** (for example on the last day of the month). The block is saved, the assignment stays, and the admin sees it in the conflicts banner on the Auto-Schedule tab. Owner decision 2026-12-02: no notification; the process is that the schedule is published only after everyone has filled in their preferences.

- **Swap removal is UI-only.** The database policy from `fix-volunteer-shift-switching-rls.sql` still lets a volunteer delete or insert their own `shift_assignments` rows through the API. Confirmed live on 2026-11-29: policies "Volunteers can remove themselves from shifts" (DELETE) and "Volunteers can add themselves to shifts" (INSERT) exist. Dropping them needs a migration.
- **"Apply to Database doesn't work"** (feedback doc) — not reproduced. The code path in `handleApplyAssignments` looks complete; needs a live reproduction.
- **"Shows March dates when we are in April"** (feedback doc) — screen not identified.
- Phone validation applies only at first registration. Existing volunteers with malformed numbers are not forced to fix them, and the profile edit form does not validate.
- No lint script. Tests cover the schedule flows above, not the whole app.
- Type-check reports 10 errors, none in code changed on 2026-11-29: `import.meta.env` has no types (missing `vite/client` reference) in `lib/supabase.ts` and three services, and `unknown` inference at `AdminDashboard.tsx` lines 879 and 971 and `VolunteerDashboard.tsx` line 1195. The Vite build does not type-check, so it still passes.
- Pre-existing unused code left untouched: `rejectSwitchRequest`, `getPendingSwitchRequests`, the `Trash2` import in `VolunteerDashboard.tsx`.
- `PRD.md` and `TECH_SPEC.md` do not exist yet.

## Next Steps

1. Review and merge the two open branches (see handoff note).
2. Click-test the three small fixes while signed in.
3. Reproduce the two unlocated feedback items with the manager.
4. Decisions pending from the owner:
   - Course graduates: no workshop choice for the first six months (needs a course-completion date on the volunteer).
   - WhatsApp notifications (availability reminder, schedule published, upcoming shift) — needs a paid WhatsApp Business provider.
   - True auto-save of availability, versus today's local draft + leave-page warning.
5. Extend tests to `lib/phoneUtils.ts` and `lib/capacityUtils.ts`; run `npm test` in CI.

## Project Structure

```
App.tsx, index.tsx, types.ts, constants.ts   app shell, shared types
components/                                   screens and modals
  AdminDashboard.tsx                          admin: volunteers, shifts, auto-schedule, events
  VolunteerDashboard.tsx                      volunteer: my shifts, monthly schedule, availability
  VolunteerWelcome.tsx                        first-time registration (name, email, phone)
  admin/CalendarView.tsx, admin/StatsView.tsx schedule result views
contexts/AuthContext.tsx                      Supabase auth session and role
lib/                                          pure helpers
  availabilityUtils.ts, capacityUtils.ts      eligibility and monthly capacity rules
  scheduleState.ts                            month's shifts; when the DB may replace the admin's on-screen schedule
  dateUtils.ts, phoneUtils.ts, mappers.ts     formatting, phone validation, DB row mapping
services/                                     Supabase calls and the scheduling algorithm
  geminiService.ts                            scheduler
  shiftAssignmentService.ts                   shift_assignments reads/writes, switch history
  shiftService.ts                             loads every stored shift (paged)
  availabilityConfirmationService.ts          per-month availability confirmations
  eventService.ts, scheduleHistoryService.ts, emailNotificationService.ts
supabase/functions/                           edge functions (reminders, notifications, invites)
supabase/migrations/                          database migrations applied via the Supabase CLI
*.sql (repo root)                             older one-off SQL scripts, run by hand
tests/                                        vitest unit and screen tests (`npm test`)
tmp/                                          scratch (git-ignored)
```
