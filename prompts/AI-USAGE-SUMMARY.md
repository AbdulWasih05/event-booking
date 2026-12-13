# How this was built with AI

A short summary of the AI-assisted workflow behind this repository. It is a summary written at the end of the
build, not a transcript: the session's prompts and replies are not reproduced here.

## Tools

- **Planning:** a separate chat with a Claude Fable model, before any code existed.
- **Building:** one Claude Code session on `claude-fable-5-2`, which delegated work to subagents on the same model.

## Workflow

1. **Plan first.** In the planning chat we brainstormed the approach against the requirements and use cases, then
   broke the work into small, well-specified tasks. The outputs are in the repository: `docs/PRD.md` (requirements,
   business rules BR-1 to BR-14, API contract, decisions), `TASKS.md`, `CLAUDE.md` (conventions and the test-first
   protocol) and the two agent definitions in `.claude/agents/`.
2. **Orchestrate.** The Claude Code session acted as an orchestrator. For each chunk of work it wrote a detailed
   brief for a subagent (scope, the business rules in play, expected status and error codes, what to test, what to
   report back) and ran the gate itself: tests, lint and typecheck.
3. **Implement test-first.** An `implementer` subagent took one brief at a time, wrote the tests, confirmed they
   failed for the right reason, then wrote the code to pass them.
4. **Review with a fresh agent.** Work went to review only once the gate passed. A read-only `reviewer` subagent,
   never the one that wrote the code, checked it against my review checklist (`.claude/agents/reviewer.md`): every
   business rule and error code, unhappy paths, anything that could crash, and the clean-code rules. Findings went
   back to an implementer and were fixed before moving on.
5. **Check it myself.** Nothing was committed or pushed without my go-ahead. Before the frontend was committed I
   went through the running app for edge cases and behaviour changes.

## The runs

Sixteen subagent runs in all, eleven by implementers and five by reviewers:

| Stage | What was done |
|-------|---------------|
| Backend foundation | Error model and validation middleware; register, login, route guards and the seed script; then a review and its fixes. |
| Backend features | Events (create, list, search, update, delete, add seats); bookings (book, list, cancel); then a full backend audit and its fixes. |
| Frontend | Scaffold, typed API client, auth and route guards; events page, booking dialog and My Bookings; admin screens and a browser-checked polish pass; then a full frontend audit and its fixes. |
| Docs | README draft and the test report. |
| Finish | A restyle of the frontend (themes, ticket-style event cards), and a last review of the whole submission against the evaluation criteria. |

Alongside the subagents, the orchestrator session drove a real browser to walk through the app end to end:
register, filter, book, cancel, and the admin create, edit, add-seats and delete flows.

## What the reviews and checks caught

- Errors from the JSON body parser returned 500 instead of a 4xx.
- bcrypt ignores everything after 72 bytes of a password; longer passwords are now refused.
- Simultaneous bookings timed out on SQLite's write lock until a single connection was enforced in code.
- `%` and `_` in a name or venue search acted as wildcards; matching now runs in code.
- A valid token for a user who no longer exists caused a 500; it is now a 401.
- Logging out in one browser tab left another tab in a broken state.
- The first use of each filter flashed a loading skeleton; the previous results now stay on screen until the new
  ones arrive.

## What I decided

- The requirements and scope, through the PRD, and what to leave out (see "Known limitations" in the main README).
- The commit cadence. I limited the number of commits, so tests and code were committed per module instead of per
  behaviour. The main README describes what the history does and does not show.
- The look of the frontend, after seeing the first version running.
- Not to deploy, and not to add idempotency keys this late; both are written up as next steps.

## What is not in this folder

The raw session transcripts and the planning chat are not published here. The main README's "My AI Usage" section
covers the same ground in more detail.
