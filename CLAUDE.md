# Event Ticket Booking System (Incubyte TDD Kata)

Take-home assessment for the Incubyte Software Craftsperson role. It is graded on four things:
a visible Red-Green-Refactor commit history, clean code, meaningful tests, and honest AI usage.
**Deadline: 13 Dec 2026, 22:00 IST.**

Sources of truth:
- `docs/PRD.md`: requirements, business rules (BR-x), API contract, decisions.
- `TASKS.md`: progress and the next task. Update it as work happens.
If this file, the PRD and the task list disagree, stop and ask the human.

## Non-negotiables

1. **TDD, always.** No production code without a failing test first. Scaffolding and config are the only exception (`chore:` commits).
2. **Commit protocol** below, on every behaviour.
3. **AI co-author trailer** on every commit where AI was involved (in this repo: all of them).
4. **Never edit, summarise or reformat anything in `prompts/`.**
5. **No copied code** from other repositories, and nothing reused from earlier Incubyte katas.
6. **Keep it simple.** Senior means clear and correct, not elaborate. Add an abstraction only when a second real use exists.
   Not allowed: DI containers, CQRS, event buses, generic repository base classes, Redux, microservices, monorepo tooling (Nx/Turbo).

## Stack

- **Backend:** Node 20, TypeScript (strict), Express, Prisma, SQLite (file DB), zod, bcrypt, jsonwebtoken, Jest + Supertest.
- **Frontend:** React + TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Vitest + React Testing Library.
- **Tooling:** ESLint + Prettier, GitHub Actions CI (lint, typecheck, test).

Prisma does not support enums on SQLite. Store `role`, `category` and `status` as `String`, and enforce the allowed values with zod schemas plus TypeScript union types.

## Layout

```
backend/
  prisma/            schema.prisma, migrations, seed.ts
  src/
    app.ts           createApp(deps): builds the Express app (no listen), used by tests
    server.ts        reads env, calls createApp, listens
    config.ts        env parsing with zod (JWT_SECRET, DATABASE_URL, PORT)
    errors.ts        AppError + subclasses, error middleware
    auth/            routes, controller, service, middleware (requireAuth, requireAdmin)
    events/          routes, controller, service, schemas
    bookings/        routes, controller, service, schemas
    shared/          clock.ts, validate.ts (zod middleware)
  tests/             *.test.ts (integration via Supertest), helpers/ (db reset, auth tokens, factories)
frontend/
  src/
    api/             typed fetch client + one module per resource
    auth/            AuthContext, ProtectedRoute, AdminRoute
    pages/           Login, Register, Events, MyBookings, Admin
    components/      EventCard, BookButton, BookingDialog, EventForm, ...
docs/                PRD.md, screenshots/, test-report/
prompts/             raw AI chat exports (never edited)
```

## Commands

Backend (`cd backend`): `npm run dev`, `npm test`, `npm run test:coverage`, `npm run lint`, `npm run typecheck`,
`npm run db:migrate`, `npm run db:seed`.
Frontend (`cd frontend`): `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

**Gate** = test + lint + typecheck all clean for the package you touched.

## Code conventions

- **Layers:** routes (wiring only) -> controller (HTTP in/out) -> service (business rules) -> Prisma.
  Services are created by plain factory functions that take `{ prisma, clock }`. No framework.
- **Validation at the edge:** zod schemas per endpoint, `.strict()` so unknown fields are rejected.
- **Errors:** throw `AppError` subclasses (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`).
  One middleware maps them to `{ "error": { "code": "INSUFFICIENT_SEATS", "message": "...", "details"?: ... } }`.
  Error codes are listed in the PRD. Never leak stack traces.
- **Money:** integer paise, named `...InPaise`. No floats for money anywhere.
- **Time:** store UTC. "Now" always comes from the injected `clock`, never `new Date()` inside services, so tests stay deterministic.
- **Seat changes are atomic:** conditional `updateMany` (`where seatsAvailable >= n`) inside a transaction. Never read, then write.
- **Naming:** use the domain words from the PRD (Event, Booking, eventCode, seatsAvailable, startsAt).
- **Comments** explain why, not what. Short JSDoc on public service functions.
- Functions small; no file over ~200 lines without a reason.

## Testing

- Backend tests are mainly integration tests: Supertest against `createApp()` with a separate SQLite test DB, reset before each test.
  Pure rules (for example "can this booking be cancelled?") get plain unit tests.
- Every business rule in PRD section 5 has at least one test, and its name starts with the rule id:
  `it("[BR-3] rejects a booking when tickets exceed seats available, leaving seats unchanged")`.
- Test the unhappy paths as seriously as the happy ones (auth missing, wrong role, bad input, conflicts).
- Frontend: behaviour tests only (BookButton disabled states, BookingDialog validation, Cancel button visibility, protected routes).
  Mock the `api/` modules, not `fetch` internals.
- Coverage target: about 90% lines on backend services. Do not write tests just to raise the number.

## Commit protocol

Conventional Commits. For each behaviour:

1. **RED** `test(scope): <behaviour>`: test files only. Run the suite and confirm the new test fails **for the right reason**. Commit.
2. **GREEN** `feat(scope): <behaviour>` (or `fix`): the minimal code to pass. Gate must be clean. Commit.
3. **REFACTOR** `refactor(scope): <what>`: only when it improves the code. Suite stays green. Commit.

Body: 1 to 3 lines saying what changed and how AI was used. Then **two empty lines**, then exactly this trailer and no other attribution:

```
test(bookings): [BR-3] reject booking above seats available

Claude Code wrote the test from BR-3 in the PRD; reviewed and adjusted the assertion on seats.


Co-authored-by: Claude Code <noreply@anthropic.com>
```

No "Generated with" lines, no session links, no emojis.

## Agent loop

Roles:
- **Orchestrator** (the main session): never writes feature code. It picks the next task, delegates, runs the gate, and updates `TASKS.md`.
- **implementer** subagent (`.claude/agents/implementer.md`): one task, strict TDD commits.
- **reviewer** subagent (`.claude/agents/reviewer.md`): always a **fresh** instance, read-only, and never the one that wrote the code.

Per task:
1. Mark the task `[~]` in `TASKS.md` and note the current HEAD SHA as its start.
2. Spawn `implementer` with the task id.
3. Run the gate yourself. If it fails, send the output back to an implementer.
4. Spawn a fresh `reviewer` in task mode with the task id and the SHA range.
5. If it finds blockers or should-fix items, spawn `implementer` to fix them (test-first if behaviour changes).
   At most **2 review cycles**, then mark the task `[!] needs human` with a note and move on.
6. Mark the task `[x]` with its commit range, then commit `chore(tasks): complete T2.7`.

Milestones: at the end of M2 (backend) and M4 (frontend), spawn a fresh reviewer in **audit mode** on the whole repo.
Then **pause for the human**: summarise the key decisions and anything they must be able to explain in the interview.

Run backend tasks one at a time (they share the schema). Frontend tasks can run in parallel only on separate git worktrees, after M2 is done.

## AI history (`prompts/`)

The assessment requires every AI session used, **unedited**. At the end (task T5.5):
- Copy all Claude Code transcripts for this project, including subagent transcripts, from `~/.claude/projects/<this-project>/` into `prompts/claude-code/` as they are.
- Add any other AI chats used for this kata (for example the planning chat) as exported files or public share links.
- The only allowed redactions are credentials, personal information and local file paths.
