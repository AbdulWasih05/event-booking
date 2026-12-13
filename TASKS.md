# Tasks

Status: `[ ]` todo, `[~]` in progress, `[x]` done, `[!]` needs human.
Each task follows the TDD loop in CLAUDE.md, then a fresh-reviewer pass. Note the commit range when done.
**Deadline: Sun 13 Dec 2026, 22:00 IST. Aim to finish by 18:00 to leave a buffer.**

Rough plan: M0 to M2 on Saturday, M3 to M5 on Sunday.

## M0: Setup

- [x] **T0.1** Repo init: `.gitignore`, `.editorconfig`, README stub, folder layout, `.env.example`. (chore) `aab3fbe`
- [x] **T0.2** Backend scaffold: TS strict, Express `createApp`, Jest + Supertest, ESLint + Prettier. First test-first behaviour: `GET /api/health`. `6d190f4..e71f8ea`
- [x] **T0.3** Prisma + SQLite: User, Event, Booking schema, migration, test DB setup and reset helper. `6d190f4`
- [x] **T0.4** Error handling: `AppError` family, error middleware, zod `validate` middleware, 404 for unknown routes. Test-first. `0f26dac` + auth commits of 12 Dec
- [x] **T0.5** GitHub Actions CI: lint, typecheck, test for the backend (frontend added in T3.1). `6d190f4`

## M1: Auth

- [x] **T1.1** Register: validation, unique email (409), bcrypt hash, role USER, returns user + token, never returns passwordHash. auth commits of 12 Dec
- [x] **T1.2** Login: JWT on success, same 401 for unknown email and wrong password. auth commits of 12 Dec
- [x] **T1.3** `requireAuth` and `requireAdmin` middleware: 401 missing/invalid/expired token, 403 wrong role (BR-9). auth commits of 12 Dec
- [x] **T1.4** Seed script: one admin, one user, a handful of upcoming events (plus one past and one sold out, for demo). auth commits of 12 Dec

## M2: Events and bookings (backend)

- [x] **T2.1** Create event: admin only, validation (BR-11), unique code (BR-1). events commits of 12 Dec
- [x] **T2.2** List upcoming events, sorted (BR-12). events commits of 12 Dec
- [x] **T2.3** Search: each filter on its own, then combined; invalid params give 400. events commits of 12 Dec
- [x] **T2.4** Update event: partial, code uniqueness on update (BR-1), seats not editable (BR-14), 404. events commits of 12 Dec
- [x] **T2.5** Delete event: 204, blocked with confirmed bookings (BR-13), 404. events commits of 12 Dec
- [x] **T2.6** Add seats (BR-10), admin only. events commits of 12 Dec
- [x] **T2.7** Book tickets: BR-2, BR-3, BR-4, BR-5, price snapshot, atomic decrement. Include a test firing concurrent bookings for the last seats. events commits of 12 Dec
- [x] **T2.8** My bookings: own bookings only, newest first, event summary included. events commits of 12 Dec
- [x] **T2.9** Cancel booking: BR-6, BR-7, BR-8, seats returned in one transaction. events commits of 12 Dec
- [x] **T2.10** Milestone audit (fresh reviewer, audit mode) and fixes. Save the coverage report. **Human checkpoint.**

## M3: Frontend foundation

- [x] **T3.1** Vite + React + TS + Tailwind, Vitest + RTL, ESLint. Typed API client, error mapping. Add frontend to CI.
- [x] **T3.2** AuthContext, ProtectedRoute, AdminRoute, app shell with nav. Test-first on the route guards.
- [x] **T3.3** Login and Register pages with validation and server errors.

## M4: Frontend features

- [x] **T4.1** Events page: cards, search and filter panel, loading/empty/error states.
- [x] **T4.2** Book flow: BookButton disabled rules (sold out, started) and BookingDialog quantity validation, tested.
- [x] **T4.3** My Bookings: list, status badges, Cancel only when allowed, tested.
- [x] **T4.4** Admin: events table, create/edit form, delete with confirm, add seats.
- [x] **T4.5** Polish pass: responsive at 360px, 768px and 1280px, focus states, toasts, consistent spacing.
- [x] **T4.6** Milestone audit (fresh reviewer, audit mode) and fixes. **Human checkpoint.**

## M5: Docs and submission

- [x] **T5.1** README: overview, architecture sketch, setup (backend and frontend), env vars, decisions summary, next steps, **My AI Usage** (tools, how used, reflection).
- [x] **T5.2** Test report: run both suites with coverage, save the output under `docs/test-report/`, link from the README.
- [x] **T5.3** Screenshots of every page (desktop and one mobile) in `docs/screenshots/`, embedded in the README.
- [!] **T5.4** Optional: deploy (frontend on Vercel, backend on a host with a persistent disk) and add the live link. Skip if short on time.
- [!] **T5.5** **Human:** export all AI sessions into `prompts/` unedited (see CLAUDE.md). Redact only credentials, personal info and local paths.
- [ ] **T5.6** Final check by a fresh reviewer against the deliverables list below, then submit the public repo link (or `git bundle create <full-name>.bundle --all` and `git bundle verify`).

## Deliverables checklist (T5.6)

- [ ] First commit dated after the assessment was received
- [ ] Red, green, refactor pattern visible in `git log --oneline`
- [ ] Every AI-assisted commit has the co-author trailer
- [ ] Every BR-x has a named test
- [ ] README has setup, screenshots, test report and "My AI Usage"
- [ ] `prompts/` holds every session, unedited
- [ ] No secrets or `.env` committed
- [ ] Fresh clone: setup steps work exactly as written

## Notes and needs-human

- Local Node is 22; CI pins Node 20 as per the stack.
- Prisma pinned to v6: v7 needs a driver adapter and extra config, which adds setup for no benefit here.
- Tests run with `maxWorkers: 1` because all test files share one SQLite file.
- T2.5 decision: deleting an event also deletes its cancelled bookings in the same transaction; confirmed bookings block the delete through the foreign key (BR-13). The PRD decisions table does not record this yet: human to confirm.
- Commit cadence (human decision, 11 Dec): at most 3 to 4 commits a day. Work is still done test-first, but RED and GREEN are committed per module (all of a module's tests, then its code), not per behaviour. Reviewer fixes are folded into the GREEN commit.
- Reviews run per commit-sized chunk (T0.4 + M1 together), on the working tree before committing.
- Error codes added beyond the PRD list: `PAYLOAD_TOO_LARGE` (413), `UNSUPPORTED_MEDIA_TYPE` (415), `INTERNAL_ERROR` (500).
- README (T5.1) must say: copy `backend/.env.example` to `backend/.env` before `npm run dev`; Node 20.6 or later; demo logins from the seed.
- T2.10 audit (12 Dec): no blockers. Fixed before committing: single SQLite connection enforced in code (`shared/prisma.ts`), literal and non-ASCII-safe name/venue search, 401 for a token whose user no longer exists, shared id schema and validation helper, about 22 redundant test rows removed. Backend: 273 tests, 98% line coverage.
- README next steps (T5.1): roles in a token are trusted for 24h with no DB lookup; cancelling can lift seatsAvailable above the 1,000,000 input cap; no `start` script for a production build; one SQLite connection limits write throughput.
- T4.6 audit (12 Dec): no blockers. Fixed before committing: a 401 after logging out in another tab, Cancel staying visible after an event starts, the booking dialog closing mid-request, untested refreshes and redirects, duplicated form and alert code, admin actions off-screen on a phone. Frontend: 268 tests in 27 files.
- Frontend commits (12 Dec): `test(frontend)` holds the scaffold, CI job and every test; at that commit the tests fail on missing modules. The code, README, test report and screenshots are left uncommitted for the human's own changes and final commit.
- T5.1 README is a draft with two `TODO(author)` placeholders (planning chat link, personal reflection). Update its commit-history paragraph and commit count after the final commit. `prompts/` is still empty (T5.5).
- Backend Jest timeout raised to 15 s after timeouts in the DB reset hook on a loaded machine.
- Seeded events all start at the time of day the seed was run (11:48 pm in the screenshots).
- 13 Dec: frontend restyled at the human's request to the Geist-based "case study" system (light and dark themes, ticket-stub event cards, category colours, hero, category chips). Behaviour unchanged; the first-time filter flash was fixed with `keepPreviousData`. Frontend: 303 tests in 30 files. Screenshots retaken.
- 13 Dec: evaluator-style review run against Incubyte's stated criteria. Acted on: README summary block, assumptions list, fuller commit-history disclosure, extra known limitations (idempotency, ticket cap, admin visibility, Prisma CLI advisories), seed start times. Not built, by decision: idempotency keys, deployment (T5.4 skipped; recipe in the README).
- T5.5 (13 Dec, human decision): the raw session transcripts are not published. `prompts/AI-USAGE-SUMMARY.md` holds a short summary of the workflow instead, and the README says so. This departs from the "unedited history" rule in `CLAUDE.md`.
