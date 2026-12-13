# EventHub — Event Ticket Booking System

A full-stack Event Ticket Booking application built with strict **Test-Driven Development (TDD)**, clean layered architecture (SOLID principles), atomic SQLite transactions, JWT authentication, and a responsive React + Tailwind CSS Single-Page Application.

---

## Project Overview & Architecture

EventHub allows users to browse and filter upcoming events, register/sign in, book tickets with real-time seat validation, view their booking history, and cancel reservations before an event begins. Administrators gain access to an Admin Dashboard to create, update, and delete events as well as replenish seat inventory.

### Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js, Express, SQLite (`better-sqlite3`), `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv` |
| **Testing** | Jest, Supertest (integration tests with isolated SQLite test databases) |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Axios |

### Clean Layered Architecture (SOLID)

```text
eveny-ticket-booking/
├── backend/
│   ├── src/
│   │   ├── app.js                  # Express app, route mounting, centralized error handler
│   │   ├── index.js                # Server entry point & non-test startup seeding
│   │   ├── db/
│   │   │   ├── database.js         # SQLite connection manager & schema initialization
│   │   │   └── seed.js             # Idempotent admin & sample event seeder (non-test)
│   │   ├── middleware/
│   │   │   └── auth.js             # JWT `authenticate` & `requireAdmin` guards
│   │   ├── routes/
│   │   │   ├── authRoutes.js       # /api/auth routes
│   │   │   ├── eventRoutes.js      # /api/events routes
│   │   │   └── bookingRoutes.js    # /api/bookings routes
│   │   ├── services/
│   │   │   ├── authService.js      # User registration, bcrypt hashing, JWT issuance
│   │   │   ├── eventService.js     # Event CRUD, search filtering, seat additions
│   │   │   └── bookingService.js   # Atomic booking & cancellation transactions
│   │   └── utils/
│   │       └── AppError.js         # Typed HTTP error class
│   └── tests/
│       ├── health.test.js          # Health endpoint smoke test
│       ├── auth.test.js            # Auth integration tests
│       ├── events.test.js          # Event CRUD & search integration tests
│       └── bookings.test.js        # Booking, seat addition & cancellation tests
├── frontend/
│   ├── src/
│   │   ├── api/client.js           # Axios instance with Bearer token interceptor
│   │   ├── context/AuthContext.jsx # Auth state & localStorage persistence
│   │   ├── components/             # Navbar, AuthModal, BookTicketsModal, EventFormModal
│   │   ├── pages/                  # EventsPage, BookingsPage, AdminDashboardPage
│   │   └── utils/format.js         # Currency, date, and form formatting helpers
├── prompts/                        # Raw, unedited AI chat logs
└── screenshots/                    # End-to-end UI verification screenshots
```

---

## Local Setup & Running Instructions

### 1. Clone / Open the Repository

```bash
cd eveny-ticket-booking
```

### 2. Backend Setup (`http://localhost:5000`)

```bash
cd backend
npm install
```

Optional environment configuration — copy [backend/.env.example](./backend/.env.example) to `backend/.env` and adjust values if desired:

```env
PORT=5000
JWT_SECRET=your_jwt_secret_here
DATABASE_PATH=./database.sqlite
```

Start the backend server:

```bash
npm start
```

> On first startup outside `NODE_ENV=test` (when the `users` table is empty), the backend automatically seeds a default Admin account and 4 sample upcoming events:
> - **Admin Email:** `admin@eventhub.com`
> - **Admin Password:** `Admin@123`

Run the backend test suite:

```bash
npm test
```

### 3. Frontend Setup (`http://localhost:5173`)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173/** in your browser. (Optionally set `VITE_API_URL` in `frontend/.env` if your backend runs on a non-default origin; defaults to `http://localhost:5000/api`.)

---

## API Endpoints Reference

| Group | Method | Endpoint | Auth | Business Rules & Behavior |
| --- | --- | --- | --- | --- |
| **Health** | `GET` | `/health` | Public | Returns `200 { status: "ok" }`. |
| **Auth** | `POST` | `/api/auth/register` | Public | Registers user (`role` defaults to `'user'`, supports `'admin'`), hashes password with `bcryptjs`, omits `password_hash`, rejects missing fields (`400`) & duplicate email (`409`). |
| **Auth** | `POST` | `/api/auth/login` | Public | Verifies credentials, returns `200` with JWT `token` and safe `user` object (`id`, `name`, `email`, `role`), or `401` on invalid credentials. |
| **Events** | `GET` | `/api/events` | Public | Returns all upcoming events (`date_time > now`), excluding past events. |
| **Events** | `GET` | `/api/events/search` | Public | Filters upcoming events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice`. |
| **Events** | `POST` | `/api/events` | Admin | Creates event with `event_code`, `name`, `venue`, `category`, `date_time`, `ticket_price`, `seats_available`; enforces unique `event_code` (`409`), `401` unauthenticated, `403` non-admin. |
| **Events** | `PUT` | `/api/events/:id` | Admin | Updates event details; enforces unique `event_code` (`409`); `403` non-admin. |
| **Events** | `DELETE` | `/api/events/:id` | Admin | Deletes event; `403` non-admin. |
| **Seats** | `POST` | `/api/events/:id/add-seats` | Admin | Validates whole-number `seats >= 1` (`400`) and atomically increments `seats_available`. |
| **Bookings** | `POST` | `/api/events/:id/book` | User / Admin | Validates whole-number `tickets >= 1`, `date_time > now`, and `tickets <= seats_available` (`400`); atomically decrements `seats_available` and inserts `'confirmed'` booking with `total_price = ticket_price * tickets`. |
| **Bookings** | `GET` | `/api/bookings/me` | User / Admin | Returns only the authenticated user's bookings joined with event metadata (`event_code`, `event_name`, `venue`, `category`, `date_time`, `ticket_price`). |
| **Bookings** | `POST` | `/api/bookings/:id/cancel` | Owner | Ensures owner (`403` otherwise), non-cancelled status (`400` on double cancel), and upcoming event (`400` if past); atomically sets `status = 'cancelled'` and restores `tickets` to `seats_available`. |

---

## Application Screenshots

### 1. Upcoming Events Dashboard & Search/Filter Bar
![Upcoming Events Dashboard](./screenshots/Screenshot%202026-12-13%20153743.png)

### 2. Login & Registration Modal (with Demo Admin Hint)
![Login Modal](./screenshots/Screenshot%202026-12-13%20154107.png)

### 3. Ticket Booking Modal & Live Total Price Calculation
![Booking Modal](./screenshots/Screenshot%202026-12-13%20154137.png)

### 4. My Bookings Page (Confirmed Reservation)
![My Bookings Confirmed](./screenshots/Screenshot%202026-12-13%20154240.png)

### 5. Admin Dashboard (Create, Edit, Delete & Quick Add Seats)
![Admin Dashboard](./screenshots/Screenshot%202026-12-13%20154340.png)

### 6. My Bookings Page (After Cancellation & Seat Restoration)
![My Bookings Cancelled](./screenshots/Screenshot%202026-12-13%20154423.png)

---

## Test Report

Exact Jest test runner output from `npm test` in `/backend`:

```text
> backend@1.0.0 test
> jest

PASS tests/health.test.js
PASS tests/auth.test.js
PASS tests/events.test.js
PASS tests/bookings.test.js

Test Suites: 4 passed, 4 total
Tests:       40 passed, 40 total
Snapshots:   0 total
Time:        2.478 s, estimated 3 s
Ran all test suites.
```

---

## My AI Usage

### AI Tools Used
- **Google Gemini** (architectural planning & prompt engineering)
- **Google Antigravity** (autonomous local coding agent for TDD test authoring, backend/frontend implementation, terminal verification, and Git workflow)

### How Each Tool Was Used
- **Google Gemini**: Used to structure the 3-hour execution plan, break the system down into incremental TDD Red-Green steps, design the API contracts and edge cases (such as double-cancellation prevention, past-event booking/cancellation rejection, and atomic seat updates), and craft focused prompts.
- **Google Antigravity**: Used directly inside the local repository to scaffold `/backend` and `/frontend`, install dependencies, write Jest + Supertest integration test suites *before* implementation (Red commits `32c0a3f` and `1d4c257`), implement the SOLID-structured Express services, SQLite schema, and atomic `db.transaction()` booking flows (Green commits `e1c6af0` and `a0aa2cc`), build the React + Tailwind CSS SPA (commit `efc1ee4`), run the local servers, and capture verification logs.

### Reflection on AI Impact
- **Enforced TDD Discipline**: Separating prompts into explicit Red and Green phases kept test design independent from implementation details and produced a clear, auditable commit history with `Co-authored-by` attribution.
- **Accelerated Scaffolding & Iteration**: AI eliminated repetitive setup and UI boilerplate, leaving more time to focus on domain invariants (like SQLite `WAL` cleanup on Windows in test teardown, date-range boundary normalization, and atomic seat inventory guarantees).
- **Human Verification Remained Essential**: Every generated feature still required active review—verifying test isolation across runs, validating edge-case HTTP status codes, and manually testing login, booking, cancellation, and admin seat-addition flows live in the browser.

---

## Prompt Logs

Complete, unedited AI session transcripts are preserved in [`/prompts`](./prompts):
- [`prompts/antigravity-session.md`](./prompts/antigravity-session.md)
- [`prompts/gemini-planning-session.txt`](./prompts/gemini-planning-session.txt)
