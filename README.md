# Stagepass: Event Ticket Booking System

[![CI](https://github.com/AbdulWasih05/event-booking/actions/workflows/ci.yml/badge.svg)](https://github.com/AbdulWasih05/event-booking/actions/workflows/ci.yml)

Stagepass is a full-stack app where users browse upcoming events, book tickets and manage their bookings, and admins manage
events and seat capacity. It was built test-first for the Incubyte TDD kata; the requirements, business rules
(BR-1 to BR-14) and decisions are in [docs/PRD.md](docs/PRD.md).

**At a glance**

- **What it does:** browse and filter events, book tickets without overselling, cancel bookings, and manage events
  and seats as an admin. Light and dark themes, usable from 360px wide.
- **Run it:** two terminals, `npm install` and `npm run dev` in `backend/` and `frontend/`, after one migrate and
  seed. Full steps in [Getting started](#getting-started); demo logins are listed there.
- **Tests:** 273 backend tests (98.59% line coverage) and 303 frontend tests, all passing. See
  [Running the tests](#running-the-tests) and the [test report](docs/test-report/README.md).
- **CI:** GitHub Actions runs lint, typecheck, tests and the frontend build for both packages on every push.
- **Why it is built this way:** [Key decisions](#key-decisions),
  [Assumptions and interpretations](#assumptions-and-interpretations) and
  [Known limitations](#known-limitations-and-next-steps).
- **How AI was used:** [My AI Usage](#my-ai-usage).

## Features

Users (anyone who registers):

- Register and log in (JWT, 24 hour expiry).
- Browse upcoming events, soonest first.
- Search and filter by name, venue, category, date range and price range, with one-click category chips.
- Book tickets through a dialog that limits the quantity to the seats left. The button is disabled with a visible
  reason ("Sold out" / "Already started") when booking is not possible.
- See their own bookings, newest first, and cancel a confirmed booking before its event starts.
- Switch between light and dark themes; the choice is remembered, and the page follows the system setting until
  one is made.

Admins (created by the seed script only) can do all of the above, plus:

- Create, edit and delete events. An event with confirmed bookings cannot be deleted.
- Add seats to an event.

## Tech stack

- **Backend:** Node, TypeScript (strict), Express 5, Prisma 6, SQLite (file database), zod, bcrypt, jsonwebtoken.
  Tests: Jest + Supertest.
- **Frontend:** React 19 + TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, lucide-react icons and
  the Geist typefaces (self-hosted through npm, no network font requests).
  Tests: Vitest + React Testing Library.
- **Tooling:** ESLint + Prettier, and a GitHub Actions workflow (see [Running the tests](#running-the-tests)).

## Getting started

Prerequisites: Node 20.6 or later for the backend and Node 20.19 or later for the frontend (the `engines` fields in
the two `package.json` files), with npm. It was developed on Node 22. No Docker and no external database are needed.

The backend and the frontend are two separate packages. Use one terminal for each.

### 1. Backend (port 3000)

```bash
cd backend
npm install
cp .env.example .env          # Windows cmd: copy .env.example .env    PowerShell: Copy-Item .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

- Open `backend/.env` and set `JWT_SECRET` to your own value of at least 16 characters. The server refuses to start
  with a shorter one. (The placeholder in `.env.example` is long enough to run locally as it is.)
- `npm run db:migrate` creates the SQLite file `backend/prisma/dev.db` and applies the migrations.
- `npm run db:seed` adds the demo logins and eight demo events (one sold out, one already started). It is safe to
  run again.
- `npm run dev` prints `API listening on http://localhost:3000`. Check it at `http://localhost:3000/api/health`.

### 2. Frontend (port 5173)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to the backend on `http://localhost:3000`, so the
frontend needs no `.env` file in development and the backend needs no CORS setup.

### Demo logins

The seed prints these at the end of its run:


| Role  | Email               | Password      |
| ----- | ------------------- | ------------- |
| ADMIN | `admin@example.com` | `Admin@12345` |
| USER  | `user@example.com`  | `User@12345`  |

Registering through the app always creates a USER.

### Environment variables


| Package  | Variable       | Required | Default                                  | Purpose                                                                                                                                                                |
| -------- | -------------- | -------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| backend  | `DATABASE_URL` | yes      | none (`file:./dev.db` in `.env.example`) | SQLite file, relative to`backend/prisma/`.                                                                                                                             |
| backend  | `JWT_SECRET`   | yes      | none                                     | Signs the login tokens. At least 16 characters.                                                                                                                        |
| backend  | `PORT`         | no       | `3000`                                   | Port the API listens on. The Vite proxy expects 3000.                                                                                                                  |
| frontend | `VITE_API_URL` | no       | `/api` (same origin)                     | Base URL of the API. Set it only when the API is served from another origin; that backend would then have to allow the origin (CORS), which this code does not do yet. |

Templates: `backend/.env.example` and `frontend/.env.example`. Real `.env` files are git-ignored.

## Screenshots

Taken from the app running locally against the seeded demo data (there is no hosted deployment; see
[Known limitations](#known-limitations-and-next-steps)). Light theme unless marked.

Desktop:

<table>
  <tr>
    <td><img src="docs/screenshots/desktop-events.png" width="260" alt="Events page"><br>Upcoming events</td>
    <td><img src="docs/screenshots/desktop-events-filtered.png" width="260" alt="Events page with filters applied"><br>Search and filters</td>
    <td><img src="docs/screenshots/desktop-booking-dialog.png" width="260" alt="Booking dialog"><br>Booking dialog</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-my-bookings.png" width="260" alt="My Bookings page"><br>My Bookings</td>
    <td><img src="docs/screenshots/desktop-login.png" width="260" alt="Login page"><br>Login</td>
    <td><img src="docs/screenshots/desktop-register.png" width="260" alt="Register page"><br>Register</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-admin-table.png" width="260" alt="Admin events table"><br>Admin: events table</td>
    <td><img src="docs/screenshots/desktop-admin-event-form.png" width="260" alt="Admin event form"><br>Admin: create or edit an event</td>
    <td><img src="docs/screenshots/desktop-admin-add-seats.png" width="260" alt="Admin add seats dialog"><br>Admin: add seats</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-admin-delete-confirm.png" width="260" alt="Admin delete confirmation"><br>Admin: delete confirmation</td>
    <td><img src="docs/screenshots/desktop-events-dark.png" width="260" alt="Events page in the dark theme"><br>Upcoming events, dark theme</td>
    <td></td>
  </tr>
</table>

Mobile:

<table>
  <tr>
    <td><img src="docs/screenshots/mobile-events.png" width="180" alt="Events page on mobile"><br>Events</td>
    <td><img src="docs/screenshots/mobile-booking-dialog.png" width="180" alt="Booking dialog on mobile"><br>Booking dialog</td>
    <td><img src="docs/screenshots/mobile-my-bookings.png" width="180" alt="My Bookings on mobile"><br>My Bookings</td>
    <td><img src="docs/screenshots/mobile-admin-table.png" width="180" alt="Admin events on mobile"><br>Admin</td>
    <td><img src="docs/screenshots/mobile-events-dark.png" width="180" alt="Events page on mobile in the dark theme"><br>Events, dark theme</td>
  </tr>
</table>

## Running the tests

```bash
cd backend
npm test                 # Jest + Supertest against a separate SQLite test database (prisma/test.db)
npm run test:coverage    # the same, with a coverage table
npm run lint
npm run typecheck
```

```bash
cd frontend
npm test                 # Vitest + React Testing Library
npm run lint
npm run typecheck
npm run build
```

The backend tests need no `.env` file and never touch `dev.db`.

Latest recorded run (13 Dec 2026, Node 22.23.2, Windows): backend 20 suites and 273 tests, all passing, with 98.59%
line coverage; frontend 30 test files and 303 tests, all passing.
The full output, the coverage
table and a table mapping every business rule to its tests are in
[docs/test-report/README.md](docs/test-report/README.md). No coverage provider is installed for the frontend, so
there is no frontend coverage figure.

`.github/workflows/ci.yml` defines two jobs on Node 20, for pushes to `main` and for pull requests: the backend job
runs `npm ci`, `npm run db:generate`, lint, typecheck and the tests; the frontend job runs `npm ci`, lint, typecheck,
the tests and the build.

## Architecture

```
Browser
  |
  v
React app (Vite dev server, port 5173)      pages -> components -> api/ (typed fetch client)
  |   /api/*  (proxied in development)
  v
Express app (port 3000)
  routes  ->  controller  ->  service  ->  Prisma  ->  SQLite file
  wiring      HTTP in/out     business     queries     backend/prisma/dev.db
  + auth                      rules
  + zod validation
```

Request flow, for `POST /api/events/:id/book`:

1. The route checks the bearer token (`requireAuth`) and validates the params and body with a strict zod schema;
   unknown fields are rejected.
2. The controller passes the user id, event id and ticket count to the booking service and turns the result into
   the HTTP response.
3. The service applies the business rules inside one transaction and throws an `AppError` subclass when a rule is
   broken.
4. One error middleware turns every error into `{ "error": { "code", "message", "details"? } }`.

Services are created by plain factory functions that receive `{ prisma, clock }`; `createApp(deps)` builds the
Express app without listening, which is what the tests drive with Supertest.

```
backend/
  prisma/            schema.prisma, migrations/, seed.ts
  src/
    app.ts           createApp(deps): builds the Express app (no listen)
    server.ts        reads env, calls createApp, listens
    config.ts        env parsing with zod
    errors.ts        AppError family and the error middleware
    auth/            routes, controller, service, schemas, tokens, middleware (requireAuth, requireAdmin)
    events/          routes, controller, service, schemas
    bookings/        routes, controller, service, schemas
    shared/          clock, prisma client factory, Prisma error helpers, shared schemas, validate middleware
  tests/             *.test.ts (Supertest integration tests) and helpers/
frontend/
  src/
    api/             typed fetch client, error mapping, one module per resource
    auth/            AuthContext, ProtectedRoute, AdminRoute, session storage
    pages/           Login, Register, Events, MyBookings, Admin, NotFound
    components/      Topbar, ThemeToggle, EventCard, BookButton, BookingDialog, EventForm, dialogs, form fields, toasts
    lib/             formatting, rupee parsing, event time and filter helpers
docs/                PRD.md, screenshots/, test-report/
prompts/             AI-USAGE-SUMMARY.md, a summary of how AI was used
```

## API summary

Base path `/api`. JSON only. Every event and booking endpoint needs `Authorization: Bearer <jwt>`.


| Method | Path                    | Access | Success                                                                                                                               |
| ------ | ----------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/auth/register`        | Public | 201`{ user, token }`                                                                                                                  |
| POST   | `/auth/login`           | Public | 200`{ user, token }`                                                                                                                  |
| GET    | `/events`               | User   | 200`Event[]`, upcoming only, soonest first                                                                                            |
| GET    | `/events/search`        | User   | 200`Event[]`. Query: `name`, `venue`, `category`, `from`, `to`, `minPriceInPaise`, `maxPriceInPaise`; all optional, combined with AND |
| POST   | `/events`               | Admin  | 201`Event`                                                                                                                            |
| PUT    | `/events/:id`           | Admin  | 200`Event` (partial update; `seatsAvailable` is not accepted)                                                                         |
| DELETE | `/events/:id`           | Admin  | 204                                                                                                                                   |
| POST   | `/events/:id/book`      | User   | 201`Booking`. Body `{ "tickets": 2 }`                                                                                                 |
| POST   | `/events/:id/add-seats` | Admin  | 200`Event`. Body `{ "seats": 50 }`                                                                                                    |
| GET    | `/bookings/me`          | User   | 200`Booking[]`, newest first, each with an event summary                                                                              |
| POST   | `/bookings/:id/cancel`  | Owner  | 200`Booking`                                                                                                                          |
| GET    | `/health`               | Public | 200`{ "status": "ok" }`                                                                                                               |

Errors always have this shape:

```json
{ "error": { "code": "INSUFFICIENT_SEATS", "message": "Not enough seats available for this booking" } }
```

`details` is added for validation errors. Stack traces are never sent.


| Status            | Code                        | When                                                                            |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------- |
| 400               | `VALIDATION_ERROR`          | Bad or unknown input, malformed JSON (BR-2, BR-10, BR-11, BR-14)                |
| 400 and other 4xx | `BAD_REQUEST`               | A request body the JSON parser refuses for any other reason                     |
| 401               | `UNAUTHORIZED`              | Missing, invalid or expired token, or a token whose user no longer exists       |
| 401               | `INVALID_CREDENTIALS`       | Unknown email or wrong password (the same response for both)                    |
| 403               | `FORBIDDEN`                 | A USER on an admin endpoint (BR-9), or cancelling someone else's booking (BR-6) |
| 404               | `NOT_FOUND`                 | Unknown event, booking or route                                                 |
| 409               | `EMAIL_TAKEN`               | Registering an email that is in use                                             |
| 409               | `EVENT_CODE_TAKEN`          | Event code in use, on create or update (BR-1)                                   |
| 409               | `INSUFFICIENT_SEATS`        | More tickets than seats left (BR-3)                                             |
| 409               | `EVENT_ALREADY_STARTED`     | Booking or cancelling after the event started (BR-4, BR-7)                      |
| 409               | `BOOKING_ALREADY_CANCELLED` | Cancelling twice (BR-8)                                                         |
| 409               | `EVENT_HAS_BOOKINGS`        | Deleting an event with confirmed bookings (BR-13)                               |
| 413               | `PAYLOAD_TOO_LARGE`         | Request body over the JSON size limit                                           |
| 415               | `UNSUPPORTED_MEDIA_TYPE`    | Request body in an encoding the parser does not support                         |
| 500               | `INTERNAL_ERROR`            | Anything unexpected; logged on the server, no details sent                      |

## Key decisions

From the PRD:


| #  | Decision                                      | Why                                                                                                                   |
| -- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| D1 | SQLite via Prisma                             | Allowed by the brief, a real on-disk database, zero setup for reviewers; Prisma keeps a later move to Postgres small. |
| D2 | Money as integer paise                        | No floating-point rounding in totals.                                                                                 |
| D3 | Atomic conditional update for seats           | No overselling under simultaneous bookings, without explicit locks.                                                   |
| D4 | Injected clock                                | The time rules (BR-4, BR-7, BR-12) are testable without waiting.                                                      |
| D5 | Admin only via the seed                       | Self-registration as admin would be a privilege-escalation hole.                                                      |
| D6 | Block deleting events with confirmed bookings | Silently deleting paid bookings is worse than asking the admin to resolve them first.                                 |
| D7 | JWT in localStorage on the client             | Simple for this scope, at the cost of XSS exposure; httpOnly cookies are the production choice.                       |
| D8 | Price snapshot on the booking                 | An admin price change must not alter existing bookings.                                                               |

Made during the build:

- **One conditional UPDATE does the seat check and the decrement.** Booking runs
  `UPDATE ... WHERE startsAt > now AND seatsAvailable >= tickets` as the first statement of its transaction. There is
  no read-then-write gap, so two requests cannot both take the last seats.
- **A single SQLite connection, enforced in code.** `backend/src/shared/prisma.ts` adds `connection_limit=1` to the
  database URL. SQLite has one writer; with several connections, simultaneous bookings timed out waiting for the
  write lock. With one, they queue and each gets a clean 201 or 409. The two layers do different jobs: the single
  connection is about availability on SQLite, and the conditional UPDATE is what keeps the count correct on a
  database with many connections, such as Postgres. The concurrency tests prove the outcome (exactly the seats
  that exist are sold); on one connection they cannot tell the conditional UPDATE from a read-then-write inside
  the transaction, so that part rests on the design, not on the test.
- **Cancel flips the status with a conditional update** (`WHERE status = 'confirmed'`) inside the transaction that
  returns the seats, so of two simultaneous cancels exactly one succeeds and the seats go back exactly once.
- **Uniqueness and the delete rule rest on database constraints**, not check-then-write. The unique indexes decide
  `EMAIL_TAKEN` and `EVENT_CODE_TAKEN`; the booking foreign key decides `EVENT_HAS_BOOKINGS`. A simultaneous request
  cannot slip between a check and a write.
- **Deleting an event also deletes its cancelled bookings**, in the same transaction, while confirmed bookings
  block the delete. Cancelled bookings hold no seats or money, so they should not make an event undeletable.
- **`seatsAvailable` is absent from the update schema (BR-14).** The schemas are strict, so a PUT that includes it
  is a 400. Seats change only through booking, cancelling and add-seats, all of which are atomic.
- **"Now" comes from an injected clock**, never `new Date()` inside a service, so the tests can set the time.
- **Name and venue search is matched in code**, not with SQL `LIKE`. `%` and `_` are then literal characters, and
  case-insensitive matching works for non-ASCII text (SQLite's `LIKE` ignores case for ASCII only). With no
  pagination, the upcoming events fit in memory.
- **Date filters use the viewer's local day.** The cards show times in the viewer's timezone, so the frontend sends
  a chosen day as that local day's first and last instant.
- **Booking errors show inside the dialog**, which stays open, so the user sees why a booking was refused next to
  the quantity they chose.

## Assumptions and interpretations

Places where this implementation takes one reading where another was possible. Each is recorded in
[docs/PRD.md](docs/PRD.md).

- **Cancel is `POST /api/bookings/:id/cancel`.** The cancel line in the brief was garbled; this is the reading the
  PRD settled on.
- **Admins exist only through the seed script (D5).** Registration always creates a USER, so nobody can make
  themselves an admin through the API.
- **An event with confirmed bookings cannot be deleted (BR-13, D6).** Deleting it would silently discard paid
  bookings; the admin has to resolve them first. Cancelled bookings do not block the delete and are removed with
  the event.
- **Seats change only through add-seats, booking and cancelling (BR-14).** A PUT that tries to set
  `seatsAvailable` is refused, so an edit can never overwrite a count that bookings are changing at the same time.
- **Lists and search show upcoming events only (BR-12).** An event that has started cannot be booked, so it is not
  shown; this also means the admin table does not list past events.

## Known limitations and next steps

- **Booking is not idempotent.** If a booking is saved but its response is lost, a retry creates a second booking
  and takes seats twice. The UI blocks double clicks but cannot block a network retry. The fix is an
  `Idempotency-Key` header stored with a unique index, returning the original booking on a repeat.
- **No per-user or per-booking ticket limit.** One user can book every remaining seat.
- **The admin sees upcoming events only, and not who booked what.** There is no attendee list and no view of
  past events.
- **Editing an event's date or price does not notify people who hold bookings**, and deleting an event removes its
  cancelled bookings from their owners' history.
- **`npm audit` reports high-severity advisories in the backend through the Prisma CLI's own dependencies.** The
  CLI runs at build and migrate time, not in the request path. The fix is Prisma 7, a breaking upgrade that needs
  a driver adapter, so it was left for later.
- **Roles in a token are trusted for 24 hours.** There is no database lookup per request, so a role change or a
  deleted account takes effect only when the token expires (a deleted user's booking attempt does get a 401).
  There are no refresh tokens and no revocation.
- **JWT in localStorage** (D7) is readable by any script on the page. httpOnly cookies with CSRF protection are the
  production choice.
- **One SQLite connection limits write throughput.** It is right for this scope; Postgres with row-level locking is
  the next step, and Prisma keeps that change small.
- **No pagination.** The list and search return every upcoming event, and the name/venue match runs in memory.
- **Cancelling can lift `seatsAvailable` above the 1,000,000 input cap** that create and add-seats enforce.
- **No deployment.** The backend has a `build` script but no `start` script for a production build, and the
  frontend expects `/api` on its own origin. The simplest route would be the backend as a Node web service with a
  persistent disk for the SQLite file (running `prisma migrate deploy` on start) and the frontend as a static site
  with a rewrite from `/api` to the backend, which keeps the browser same-origin and needs no CORS. It was scoped
  out for time.
- **No rate limiting**, including on login.
- Out of scope by design: payments, seat maps, email, multi-tenant admin.

## My AI Usage

**Tools.** Claude Code (Anthropic) was the only AI tool used in the repository itself. Before coding started, a
separate planning chat produced the PRD (`docs/PRD.md`), the task list (`TASKS.md`), `CLAUDE.md` and the two agent
definitions in `.claude/agents/`.

The planning happened first, in a separate chat with a Claude Fable model: we brainstormed the approach against
the requirements and use cases, and shaped the work into small, well-specified tasks so that the build session
could be handed to a cheaper model (Sonnet or Haiku) for cost. The build session itself ran in Claude Code on
Claude Fable 5.2; its subagents use the session's model unless one is set, and none was set in the agent
definitions.

**How I used it.** An orchestrator session delegated each task to an `implementer` subagent, which wrote the tests
first and then the code, and to a fresh read-only `reviewer` subagent, which reviewed each chunk of work and audited
the backend and the frontend. The orchestrator ran the gate (tests, lint, typecheck) itself before every commit.
All code and tests in this repository were written by Claude Code under my direction. I set the requirements, made
the product and process decisions, and reviewed the work.

The review step had two gates. First, a chunk of work was only sent for review once every test passed, along with
lint and typecheck. Second, the `reviewer` subagent checked it against my own review checklist
(`.claude/agents/reviewer.md`): each business rule and its error code, unhappy paths, anything that could crash or
fail, and the clean-code rules in `CLAUDE.md`. Its findings were fixed before the work went further. Nothing was
committed or pushed without my go-ahead, and before the frontend was committed I went through the running app
myself, looking for edge cases and changes in behaviour. That is how the flash on first use of a filter and a
hero band that stayed dark in the light theme were found and fixed.

**Commit history, candidly.** `CLAUDE.md` describes a red/green/refactor commit for every behaviour. During the
build I chose to limit the number of commits, so from the auth module onwards the tests and the code were committed
per module rather than per behaviour: a `test(...)` commit with all of a module's tests, then a `feat(...)` commit
with the code that passes them. There are no separate `refactor` commits. Within each module the tests were written
and seen failing before the code, but the commits do not show that on their own: each `test(...)` and `feat(...)`
pair was cut from a finished working tree, one straight after the other, which is why their timestamps are seconds
apart. At `af16e04` the new tests fail one by one; at `ad8bdb4` and `55a3d3b` the suites fail on modules that do
not exist yet, not on assertions. The per-behaviour red and green steps were reported by each subagent as it worked; that
record is in the session transcripts, which are not published here, so the git history is the only evidence in
this repository and it shows the coarser picture described above. If I did this again I would commit each behaviour as it happened, as `CLAUDE.md` says. Fixes that came out of reviews were folded into the `feat` commits, so they are
not visible as separate commits.

Every commit was AI-assisted. All but the first three carry the
`Co-authored-by: Claude Code <noreply@anthropic.com>` trailer.

**What the reviews caught.** Examples that were found by the reviewer subagent and fixed before committing:

- Errors raised by the JSON body parser were returning 500 instead of a 4xx.
- bcrypt silently ignores everything after 72 bytes of a password; longer passwords are now refused.
- Simultaneous bookings timed out on SQLite's write lock until the single connection was enforced in code.
- `%` and `_` in a name or venue search acted as `LIKE` wildcards; the match now runs in code.
- A still-valid token for a user who no longer exists caused a 500; it is now a 401.

**Where the history lives.** [prompts/AI-USAGE-SUMMARY.md](prompts/AI-USAGE-SUMMARY.md) is a short summary of the
workflow: the planning, the sixteen subagent runs and what the reviews caught. It is a summary, not a transcript;
the raw session history and the planning chat are not published in this repository.

**Reflection.**

I'm proud of how the kata handles the last seat, and it was the part I enjoyed digging into most (the booking
logic is in `backend/src/bookings`). The obvious version reads `seatsAvailable`, checks it, then writes the new
count. That passes every test on one machine and breaks the moment two users book the last seats at the same
time: both read 2, both pass the check, and the event is oversold.

So booking is one conditional update inside a transaction: decrement seats only where `seatsAvailable` is still at
least the requested tickets, then create the booking with the ticket price snapshotted at that moment. If no row
was updated, nobody got the seats, the request fails with `INSUFFICIENT_SEATS`, and seats never change on a failed
request. Cancelling returns the seats in the same transaction that flips the status, so a double cancel can't hand
seats back twice. A test fires ten simultaneous bookings at the last three seats and asserts that exactly three
succeed.

What I'd still improve: SQLite serialises writes, so that concurrency test is weaker than it would be on Postgres,
and I'd run the suite against Postgres in CI. I'd add an idempotency key to the booking endpoint so a retry after a
timeout can't create a second booking, and move the JWT from localStorage to an httpOnly cookie.

## Repository guide

- [docs/PRD.md](docs/PRD.md): requirements, business rules, API contract and decisions.
- [TASKS.md](TASKS.md): the task list, progress and build notes.
- [CLAUDE.md](CLAUDE.md): the conventions and process the AI agents were given.
- [docs/test-report/](docs/test-report/README.md): test totals, backend coverage and the rule-to-test table.
- [prompts/AI-USAGE-SUMMARY.md](prompts/AI-USAGE-SUMMARY.md): a summary of how AI was used.
