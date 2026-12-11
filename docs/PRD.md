# PRD: Event Ticket Booking System

## 1. Overview

A full-stack app where users browse upcoming events, book tickets and manage their bookings,
and admins manage events and seat capacity. It is built test-first for the Incubyte TDD kata.

## 2. Goals

- Every requirement in the kata brief is met, with each business rule covered by tests.
- Bookings never oversell, even when two requests arrive at the same time.
- Setup takes a reviewer under 5 minutes (no Docker, no external DB).
- The code is small and readable enough to walk through in an interview.

## 3. Users and roles

| Role  | How they get it                         | Can do |
|-------|-----------------------------------------|--------|
| USER  | Anyone who registers                    | View and search events, book tickets, view and cancel own bookings |
| ADMIN | Created by the seed script only         | Everything a user can, plus create, update and delete events, and add seats |

Registration always creates a USER. There is no way to self-assign ADMIN.

## 4. Domain model

**User**: id (uuid), name, email (unique, lowercased), passwordHash, role, createdAt.

**Event**: id (uuid), eventCode (unique), name, venue, category, startsAt (UTC), ticketPriceInPaise (int >= 0),
seatsAvailable (int >= 0), createdAt, updatedAt.
- category is one of `concert`, `conference`, `sports`, `theatre`.
- eventCode: 3 to 20 characters, uppercase letters, digits and dashes (for example `CONC-2027-01`). Input is uppercased before validation.

**Booking**: id (uuid), userId, eventId, tickets (int >= 1), totalPriceInPaise, bookedAt, status, cancelledAt (nullable).
- status is `confirmed` or `cancelled`.
- totalPriceInPaise = the event's ticket price **at booking time** x tickets. It is stored, never recalculated.

## 5. Business rules

| ID | Rule | Error |
|----|------|-------|
| BR-1 | eventCode is unique on create **and** update. Also enforced by a DB unique constraint. | 409 `EVENT_CODE_TAKEN` |
| BR-2 | tickets must be a whole number >= 1. Seats are unchanged on failure. | 400 `VALIDATION_ERROR` |
| BR-3 | tickets must not exceed seatsAvailable. Checked and decremented atomically. Seats are unchanged on failure. | 409 `INSUFFICIENT_SEATS` |
| BR-4 | An event whose startsAt <= now cannot be booked. | 409 `EVENT_ALREADY_STARTED` |
| BR-5 | Each successful booking stores user, event, tickets, totalPriceInPaise (price snapshot), bookedAt and status `confirmed`. | - |
| BR-6 | Only the user who made a booking can cancel it. | 403 `FORBIDDEN` |
| BR-7 | A booking can be cancelled only before its event starts. | 409 `EVENT_ALREADY_STARTED` |
| BR-8 | Cancelling sets status `cancelled` and cancelledAt, and returns the tickets to seatsAvailable, in one transaction. A booking cannot be cancelled twice. | 409 `BOOKING_ALREADY_CANCELLED` |
| BR-9 | Admin-only endpoints reject USER tokens. | 403 `FORBIDDEN` |
| BR-10 | add-seats takes a whole number >= 1. | 400 `VALIDATION_ERROR` |
| BR-11 | Event fields are validated: required fields, category from the list, price and seats whole numbers >= 0, startsAt a valid future date. | 400 `VALIDATION_ERROR` |
| BR-12 | The event list and search return upcoming events only (startsAt > now), sorted by startsAt ascending. | - |
| BR-13 | An event with confirmed bookings cannot be deleted. | 409 `EVENT_HAS_BOOKINGS` |
| BR-14 | PUT cannot change seatsAvailable; seats only grow through add-seats. | 400 `VALIDATION_ERROR` |

Auth rules:
- Email is unique (409 `EMAIL_TAKEN`). Password is at least 8 characters.
- A login with an unknown email or a wrong password gives the same 401 `INVALID_CREDENTIALS`.
- A missing, invalid or expired token gives 401 `UNAUTHORIZED`.

## 6. API

Base path `/api`. JSON only. All event and booking endpoints need `Authorization: Bearer <jwt>`.
Errors always have the shape `{ "error": { "code", "message", "details"? } }`.

| Method | Path | Access | Success | Notes |
|--------|------|--------|---------|-------|
| POST | /auth/register | Public | 201 `{ user, token }` | |
| POST | /auth/login | Public | 200 `{ user, token }` | |
| GET | /events | User | 200 `Event[]` | Upcoming only (BR-12) |
| GET | /events/search | User | 200 `Event[]` | Query: `name`, `venue` (case-insensitive contains), `category`, `from`, `to` (ISO dates), `minPriceInPaise`, `maxPriceInPaise`. All optional and combined with AND. Invalid params give 400. |
| POST | /events | Admin | 201 `Event` | BR-1, BR-11 |
| PUT | /events/:id | Admin | 200 `Event` | Partial update. BR-1, BR-11, BR-14. 404 if not found. |
| DELETE | /events/:id | Admin | 204 | BR-13. 404 if not found. |
| POST | /events/:id/book | User | 201 `Booking` | Body `{ "tickets": 2 }`. BR-2 to BR-5. |
| POST | /events/:id/add-seats | Admin | 200 `Event` | Body `{ "seats": 50 }`. BR-10. |
| GET | /bookings/me | User | 200 `Booking[]` | Newest first, each with an event summary. |
| POST | /bookings/:id/cancel | Owner | 200 `Booking` | BR-6 to BR-8. 404 if not found. |
| GET | /health | Public | 200 `{ status: "ok" }` | For deploy checks. |

The brief's cancel line is garbled. We read it as `POST /api/bookings/:id/cancel`.

## 7. Frontend

Pages:
- **Login / Register**: validated forms with clear server errors.
- **Events** (home): upcoming events as cards, with search and filters (name, venue, category, date range, price range).
- **Book**: a button on each card opens a dialog to choose the quantity (1 to seatsAvailable).
  The button is disabled with a visible reason ("Sold out" / "Already started") when booking is not possible.
- **My Bookings**: a list with status badges. Cancel shows only for confirmed bookings whose event has not started.
- **Admin**: an events table, a create/edit form, delete with confirmation, and add seats.

UX: responsive from 360px up, loading, empty and error states on every page, toasts for success and failure,
prices shown as INR. The look should be clean and distinctive, with nothing gimmicky.

## 8. Non-functional

- Passwords hashed with bcrypt. JWT secret from env, 24h expiry. No secrets committed (`.env.example` only).
- Input validated at the edge. Unknown fields rejected.
- CI runs lint, typecheck and tests for both packages.
- Setup: `npm install`, migrate, seed, `npm run dev` in each package.

## 9. Decisions

| # | Decision | Why |
|---|----------|-----|
| D1 | SQLite via Prisma | Allowed by the brief, real on-disk DB, zero setup for reviewers. Prisma keeps a later switch to Postgres small. |
| D2 | Money as integer paise | Avoids floating-point rounding in totals. |
| D3 | Atomic conditional update for seats | Prevents overselling under concurrent bookings without explicit locks. |
| D4 | Injected clock | Time rules (BR-4, BR-7, BR-12) are testable without real waiting. |
| D5 | Admin only via seed | Self-registration as admin would be a privilege-escalation hole. |
| D6 | Block deleting events with confirmed bookings | Silently deleting paid bookings is worse than asking the admin to resolve them first. |
| D7 | JWT in localStorage on the client | Simple for this scope. Trade-off: XSS exposure. httpOnly cookies are the production choice and are noted in the README. |
| D8 | Price snapshot on Booking | An admin price change must not alter existing bookings. |

## 10. Out of scope

Payments, seat maps, refresh tokens, email, pagination, rate limiting, multi-tenant admin.
Mention them in the README as next steps rather than half-building them.

## 11. Deliverables

Public repo (or git bundle), README (overview, setup, screenshots, test report, "My AI Usage"), `prompts/` with unedited AI history,
and optionally a deployed app. The first commit must be dated after the assessment was received.
