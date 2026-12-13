# Test report

Every number here comes from the runs recorded in this folder. Nothing is estimated.

| File | What it is | Command |
|------|------------|---------|
| [backend.txt](backend.txt) | Backend suite summary and coverage table | `npm run test:coverage` in `backend/` |
| [backend-tests.txt](backend-tests.txt) | Backend per-test listing, so each `[BR-x]` test name is visible | `npx jest --verbose --reporters=default` in `backend/` |
| [frontend-tests.txt](frontend-tests.txt) | Frontend per-test listing | `npx vitest run --reporter=verbose` in `frontend/` |

Colour codes are stripped and the repository root is written as `.`.

## Run details

| | |
|---|---|
| Date | 13 December 2026 (IST, UTC+05:30) |
| Backend coverage run | started 17:18:25 |
| Backend verbose run | started 17:19:45 |
| Frontend verbose run | started 17:09:47 |
| Node | v22.23.2 (CI pins Node 20) |
| OS | Windows 11 |
| Backend runner | Jest, `maxWorkers: 1` (all test files share one SQLite test database, `backend/prisma/test.db`) |
| Frontend runner | Vitest 4.1.12, jsdom |

## Totals

| Package | Suites / test files | Tests | Passed | Failed |
|---------|---------------------|-------|--------|--------|
| Backend (coverage run) | 20 | 273 | 273 | 0 |
| Backend (verbose run) | 20 | 273 | 273 | 0 |
| Frontend (verbose run) | 30 | 303 | 303 | 0 |

### A note on backend timing

The two backend runs recorded here passed in full. Earlier runs on the same machine, made while it was also
running the frontend suite and a dev server, timed out in the hook that resets the database before each test
(Jest's default 5 second limit), with no assertion failures. The backend test timeout was then raised to
15 seconds in `backend/jest.config.js`, and the suite has passed on every run since.

## Backend coverage

From [backend.txt](backend.txt). Coverage is collected from `backend/src/**/*.ts` except `src/server.ts`
(the entry point that listens on a port).

| Scope | Statements | Branches | Functions | Lines |
|-------|-----------:|---------:|----------:|------:|
| **All files** | 98.13% | 92.66% | 100% | 98.59% |
| `src` (`app.ts`, `config.ts`, `errors.ts`) | 95.29% | 86.84% | 100% | 96.15% |
| `src/auth` | 98.79% | 92.85% | 100% | 98.78% |
| `src/bookings` | 98.59% | 95% | 100% | 100% |
| `src/events` | 99% | 96% | 100% | 98.94% |
| `src/shared` | 100% | 100% | 100% | 100% |

Not fully covered: `src/errors.ts` lines 87 and 101-102, `src/auth/service.ts` line 66, `src/events/service.ts`
line 33, and one branch in `src/bookings/service.ts` at line 133. That branch is the second of two simultaneous
cancels losing inside the transaction; whether a run reaches it depends on timing, so bookings shows 100% statement
coverage on some runs and 98.59% on others.

**Frontend coverage:** none. No coverage provider is installed for the frontend, and none was added for this
report, so there is no frontend coverage figure.

## Business rules and their tests

Test names are taken from [backend-tests.txt](backend-tests.txt). All files are under `backend/tests/`.

| Rule | Summary | Tests | File |
|------|---------|-------|------|
| BR-1 | eventCode unique on create and update | `[BR-1] rejects a code another event already has with 409 EVENT_CODE_TAKEN`<br>`[BR-1] rejects a code that differs from an existing one only in case` | `events.create.test.ts` |
| | | `[BR-1] rejects changing the code to one another event has with 409 EVENT_CODE_TAKEN`<br>`[BR-1] rejects a code that differs from another event’s only in case`<br>`[BR-1] lets an event keep its own code` | `events.update.test.ts` |
| BR-2 | tickets is a whole number >= 1; seats unchanged on failure | `[BR-2] rejects zero as tickets, leaving seats unchanged and nothing booked`<br>`[BR-2] rejects a negative number as tickets, ...`<br>`[BR-2] rejects a fraction as tickets, ...`<br>`[BR-2] rejects a numeric string as tickets, ...`<br>`[BR-2] rejects a number too large to store as tickets, ...`<br>`[BR-2] rejects nothing as tickets, ...` | `bookings.book.test.ts` |
| BR-3 | tickets must not exceed seatsAvailable; atomic | `[BR-3] rejects a booking when tickets exceed seats available, leaving seats unchanged`<br>`[BR-3] books exactly the remaining seats, leaving none` | `bookings.book.test.ts` |
| | | `[BR-3] sells the last 3 seats to exactly 3 of 10 simultaneous single-ticket requests`<br>`[BR-3] never sells part of a request: 10 seats and 6 simultaneous requests for 4 leave 2` | `bookings.concurrency.test.ts` |
| BR-4 | A started event cannot be booked | `[BR-4] rejects a booking at the very moment the event starts, leaving seats unchanged`<br>`[BR-4] accepts a booking one millisecond before the event starts`<br>`[BR-4] answers EVENT_ALREADY_STARTED, not INSUFFICIENT_SEATS, for an event that has started and is sold out` | `bookings.book.test.ts` |
| BR-5 | A booking stores user, event, tickets, price snapshot, bookedAt, status | `[BR-5] stores a confirmed booking with the price snapshot and responds 201 with it`<br>`[BR-5] keeps the stored total when an admin changes the ticket price afterwards` | `bookings.book.test.ts` |
| BR-6 | Only the owner can cancel | `[BR-6] rejects another user with 403 FORBIDDEN and changes nothing`<br>`[BR-6] rejects an ADMIN with 403 FORBIDDEN and changes nothing`<br>`[BR-6] answers 403, not 409, when someone else tries an already cancelled booking` | `bookings.cancel.test.ts` |
| BR-7 | Cancel only before the event starts | `[BR-7] rejects a cancel at the very moment the event starts and changes nothing`<br>`[BR-7] accepts a cancel one millisecond before the event starts` | `bookings.cancel.test.ts` |
| BR-8 | Cancel sets status and cancelledAt, returns seats, once | `[BR-8] marks the booking cancelled at the current time and returns its tickets to the event`<br>`[BR-8] rejects a second cancel with 409 BOOKING_ALREADY_CANCELLED and does not return the seats twice`<br>`[BR-8] lets only one of two simultaneous cancels through, returning the seats once` | `bookings.cancel.test.ts` |
| BR-9 | Admin-only endpoints reject USER tokens | `[BR-9] rejects a USER token on an admin-only route with 403 FORBIDDEN`<br>`[BR-9] lets an ADMIN token through` | `auth.middleware.test.ts` |
| | | `[BR-9] rejects a USER token with 403 FORBIDDEN and creates nothing` | `events.create.test.ts` |
| | | `[BR-9] rejects a USER token with 403 FORBIDDEN and changes nothing` | `events.update.test.ts` |
| | | `[BR-9] rejects a USER token with 403 FORBIDDEN and keeps the event` | `events.delete.test.ts` |
| | | `[BR-9] rejects a USER token with 403 FORBIDDEN and adds nothing` | `events.addSeats.test.ts` |
| BR-10 | add-seats takes a whole number >= 1 | `[BR-10] accepts one seat, the smallest amount allowed`<br>`[BR-10] rejects zero and leaves the seats unchanged`<br>`[BR-10] rejects a negative number and leaves the seats unchanged`<br>`[BR-10] rejects a fraction and leaves the seats unchanged`<br>`[BR-10] rejects a numeric string and leaves the seats unchanged`<br>`[BR-10] rejects a body without seats` | `events.addSeats.test.ts` |
| BR-11 | Event fields are validated | 31 tests named `[BR-11] ...`, one per invalid field value on create (see the listing) | `events.create.validation.test.ts` |
| | | `[BR-11] rejects a code shorter than 3 characters`<br>`[BR-11] rejects a code longer than 20 characters`<br>`[BR-11] rejects a code with an underscore`<br>`[BR-11] rejects a code that is not a string` | `events.create.test.ts` |
| | | `[BR-11] rejects eventCode = "AB" and changes nothing`<br>`[BR-11] rejects name = "   " and changes nothing`<br>`[BR-11] rejects venue = "" and changes nothing`<br>`[BR-11] rejects category = "comedy" and changes nothing`<br>`[BR-11] rejects startsAt = "next friday" and changes nothing`<br>`[BR-11] rejects ticketPriceInPaise = -1 and changes nothing`<br>`[BR-11] rejects a new startsAt that is not in the future` | `events.update.test.ts` |
| BR-12 | List and search return upcoming events only, soonest first | `[BR-12] leaves out events that have already started`<br>`[BR-12] leaves out an event starting exactly now, and keeps one starting a millisecond later`<br>`[BR-12] sorts by startsAt, soonest first, whatever the insertion order`<br>`[BR-12] takes "now" from the injected clock: an event drops off once it starts` | `events.list.test.ts` |
| | | `[BR-12] returns every upcoming event, soonest first, when no filter is given`<br>`[BR-12] leaves out an event that has started even when it matches the filters` | `events.search.test.ts` |
| BR-13 | An event with confirmed bookings cannot be deleted | `[BR-13] refuses to delete an event with a confirmed booking: 409 EVENT_HAS_BOOKINGS`<br>`[BR-13] keeps every booking when a confirmed one blocks the delete, cancelled ones included`<br>`[BR-13] deletes an event whose bookings are all cancelled, and those bookings with it` | `events.delete.test.ts` |
| BR-14 | PUT cannot change seatsAvailable | `[BR-14] rejects seatsAvailable in the body with 400 and leaves the seats unchanged`<br>`[BR-14] applies none of the other changes when seatsAvailable is sent with them` | `events.update.test.ts` |

`[BR-x]`-tagged backend tests: 93 of the 273 (BR-1: 5, BR-2: 6, BR-3: 4, BR-4: 3, BR-5: 2, BR-6: 3, BR-7: 2,
BR-8: 3, BR-9: 6, BR-10: 6, BR-11: 42, BR-12: 6, BR-13: 3, BR-14: 2).

### Auth rules

The auth rules in the PRD have no BR id, so these tests are not prefixed.

| Rule | Tests | File |
|------|-------|------|
| Email is unique (409 `EMAIL_TAKEN`) | `rejects an email that is already registered with 409 EMAIL_TAKEN`<br>`rejects the same email in a different case with 409 EMAIL_TAKEN` | `auth.register.test.ts` |
| Password is at least 8 characters | `rejects a password shorter than 8 characters`<br>`accepts a password of exactly 8 characters` | `auth.register.test.ts` |
| Registration always creates a USER | `rejects a role field as unknown, so nobody can register as ADMIN` | `auth.register.test.ts` |
| Unknown email and wrong password give the same 401 `INVALID_CREDENTIALS` | `rejects a wrong password with 401 INVALID_CREDENTIALS and no token`<br>`rejects an unknown email with 401 INVALID_CREDENTIALS and no token`<br>`gives an identical response for an unknown email and a wrong password` | `auth.login.test.ts` |
| Missing token gives 401 `UNAUTHORIZED` | `rejects a request with no Authorization header with 401 UNAUTHORIZED`<br>`rejects a header that is not a Bearer token`<br>`answers 401, not 403, when there is no token at all` | `auth.middleware.test.ts` |
| Invalid token gives 401 `UNAUTHORIZED` | `rejects a token that is not a JWT`<br>`rejects a token signed with a different secret`<br>`rejects a token whose payload was changed after signing`<br>`rejects an unsigned token (alg none)`<br>`rejects a correctly signed token that lacks a user id or a known role` | `auth.middleware.test.ts` |
| Expired token gives 401 `UNAUTHORIZED` | `accepts a token just before its 24 hours are up`<br>`rejects an expired token` | `auth.middleware.test.ts` |

## Frontend behaviour tests

The four behaviours `CLAUDE.md` names, with the tests that cover them in the recorded run
([frontend-tests.txt](frontend-tests.txt)). All files are under `frontend/src/`.

| Behaviour | Tests | File |
|-----------|-------|------|
| BookButton disabled states | `is enabled as "Book tickets" for an upcoming event with seats, and reports the click`<br>`is disabled and says "Sold out" when no seats are left`<br>`[BR-4] is disabled and says "Already started" once the start time is reached`<br>`says "Already started" rather than "Sold out" when both are true` | `components/BookButton.test.tsx` |
| BookingDialog validation | `[BR-2][BR-3] refuses the quantity "" inline and blocks the booking`<br>`[BR-2][BR-3] refuses the quantity "0" inline and blocks the booking`<br>`[BR-2][BR-3] refuses the quantity "1.5" inline and blocks the booking`<br>`[BR-2][BR-3] refuses the quantity "two" inline and blocks the booking`<br>`[BR-2][BR-3] refuses the quantity "6" inline and blocks the booking`<br>`accepts every seat that is left` | `components/BookingDialog.test.tsx` |
| Cancel button visibility | `[BR-7] offers Cancel only for a confirmed booking whose event has not started`<br>`[BR-7] withdraws Cancel once the server refuses with EVENT_ALREADY_STARTED` | `pages/MyBookingsPage.test.tsx` |
| Protected routes | `redirects an anonymous visitor from / to login`<br>`redirects an anonymous visitor from /bookings to login`<br>`redirects an anonymous visitor from /admin to login`<br>`shows the events page to a logged-in user`<br>`shows the bookings page to a logged-in user`<br>`[BR-9] sends a USER away from /admin to the events page`<br>`lets an ADMIN reach /admin` | `App.test.tsx` (describe `route guards`) |

Frontend tests per file: `api/client.test.ts` 12, `api/errors.test.ts` 18, `App.test.tsx` 20,
`auth/AuthContext.test.tsx` 13, `auth/redirect.test.ts` 12, `components/AddSeatsDialog.test.tsx` 8,
`components/BookButton.test.tsx` 4, `components/BookingDialog.test.tsx` 15, `components/Button.test.tsx` 2,
`components/DeleteEventDialog.test.tsx` 4, `components/Dialog.test.tsx` 7, `components/EventCard.test.tsx` 7,
`components/EventFilterPanel.test.tsx` 11, `components/EventForm.test.tsx` 21, `components/Field.test.tsx` 3,
`components/SelectField.test.tsx` 2, `components/ThemeToggle.test.tsx` 5, `components/Toast.test.tsx` 4,
`components/Topbar.test.tsx` 9, `lib/eventTime.test.ts` 4, `lib/format.test.ts` 9, `lib/formErrors.test.ts` 6,
`lib/rupees.test.ts` 18, `lib/useNow.test.ts` 4, `lib/wholeNumber.test.ts` 14, `pages/AdminPage.test.tsx` 14,
`pages/EventsPage.test.tsx` 21, `pages/LoginPage.test.tsx` 12, `pages/MyBookingsPage.test.tsx` 11,
`pages/RegisterPage.test.tsx` 13.
