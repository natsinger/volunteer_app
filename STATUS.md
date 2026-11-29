# STATUS — volunteer_app

Living document. Update after every meaningful change.

_Last updated: 2026-11-29_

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

- **Swap removal is UI-only.** The database policy from `fix-volunteer-shift-switching-rls.sql` still lets a volunteer delete or insert their own `shift_assignments` rows through the API. Confirmed live on 2026-11-29: policies "Volunteers can remove themselves from shifts" (DELETE) and "Volunteers can add themselves to shifts" (INSERT) exist. Dropping them needs a migration.
- **"Apply to Database doesn't work"** (feedback doc) — not reproduced. The code path in `handleApplyAssignments` looks complete; needs a live reproduction.
- **"Shows March dates when we are in April"** (feedback doc) — screen not identified.
- Phone validation applies only at first registration. Existing volunteers with malformed numbers are not forced to fix them, and the profile edit form does not validate.
- No automated tests exist; `package.json` has no test or lint script.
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
5. Add a test runner (`vitest`) and cover `lib/phoneUtils.ts`, `lib/capacityUtils.ts`, `lib/availabilityUtils.ts`.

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
  dateUtils.ts, phoneUtils.ts, mappers.ts     formatting, phone validation, DB row mapping
services/                                     Supabase calls and the scheduling algorithm
  geminiService.ts                            scheduler
  shiftAssignmentService.ts                   shift_assignments reads/writes, switch history
  availabilityConfirmationService.ts          per-month availability confirmations
  eventService.ts, scheduleHistoryService.ts, emailNotificationService.ts
supabase/functions/                           edge functions (reminders, notifications, invites)
supabase/migrations/                          database migrations applied via the Supabase CLI
*.sql (repo root)                             older one-off SQL scripts, run by hand
tmp/                                          scratch (git-ignored)
```
