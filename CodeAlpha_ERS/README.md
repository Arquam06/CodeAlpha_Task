# EventFlow — Event Registration System (`CodeAlpha_EventRegistrationSystem`)

A full-stack **Event Management and Registration System** built from scratch with **Node.js**, **Express.js**, **SQLite (`better-sqlite3`)**, **HTML5**, **CSS3**, and **Vanilla JavaScript** for **Task 2** of the **CodeAlpha Backend Development Internship**.

---

## Project Overview

EventFlow enables universities, student clubs, and organizations to publish events, manage seat capacity atomically, accept student registrations with unique confirmation IDs, and provide self-service lookup and cancellation—alongside a session-authenticated, CSRF-protected Admin Console with real-time SQLite analytics and CSV export.

---

## Key Features

### Public User Portal
- **Landing Page (`index.html`)**: Clean navy/white UI with CSS brand logo, hero section, quick search bar, featured open events, upcoming events, dynamic category counts, and a "How It Works" guide.
- **Event Catalog (`events.html`)**: Search by title/venue/organizer, filter by category and exact date, sort by date, and switch between **Upcoming Events**, **Completed Events**, and **All Events**.
- **Dedicated Event Details (`event-details.html`)**: Full event schedule, venue, organizer, capacity, live available seats, deadline, and registration status (`Open`, `Full`, `Closed`, `Completed`).
- **Student Registration (`register.html`) & Confirmation Pass (`confirmation.html`)**:
  - Validates required fields, email format, phone format, duplicate active registrations, full events, and past events/deadlines.
  - Generates a unique Registration ID (`ERS-YYYY-XXXXXXXX`) and renders a printable confirmation pass.
- **Self-Service Lookup & Cancellation (`lookup.html`)**: Requires **both** Registration ID and registered email address before displaying details or allowing cancellation (which releases the seat immediately).

### Admin Console
- **Secure Admin Authentication (`admin-login.html`)**: Session-based login with `bcrypt` password hashing, `express-session` HTTP-only cookies, login rate limiting, and no public signup.
- **Analytics Dashboard (`admin-dashboard.html`)**: Live database metrics (Total Events, Upcoming Events, Completed Events, Confirmed Registrations, Available Seats, Cancelled Registrations), daily registration trends chart, category capacity breakdown, recent registrations, and upcoming events.
- **Event Management (`admin-events.html`)**: Create, edit, view, publish/unpublish, and delete events (with confirmation dialog and capacity protection against active registrations).
- **Registration Management (`admin-registrations.html`)**: Search by student name/email/Registration ID, filter by event or status, inspect details, cancel registrations, and **export filtered registrations as CSV** (with formula-injection neutralization).

---

## Technology Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (Fetch API, responsive CSS Grid/Flexbox, print stylesheet)
- **Backend**: Node.js (`v24.14.1`), Express.js (`^4.21.2`)
- **Database**: SQLite via `better-sqlite3` (`^13.2.0`)
- **Authentication & Security**: `express-session`, `bcrypt`, `helmet`, `express-rate-limit`, `cors`, custom synchronizer-token CSRF middleware, parameterized SQL queries
- **Utilities**: `dotenv`, `nanoid` (`^3.3.11`)
- **Testing**: `jest` (`^29.7.0`), `supertest` (`^7.1.0`)

---

## Screenshots

> Capture screenshots from your running local instance (`http://localhost:3000`) and place them in `docs/screenshots/` before final submission:
> 1. Run `npm start` and open `http://localhost:3000/index.html` -> save as `docs/screenshots/home-landing.png`
> 2. Open `http://localhost:3000/events.html` -> save as `docs/screenshots/event-catalog.png`
> 3. Complete a registration -> save `docs/screenshots/confirmation-pass.png`
> 4. Log in at `http://localhost:3000/admin-login.html` -> save `docs/screenshots/admin-dashboard.png`

---

## Folder Structure

```text
CodeAlpha_ERS/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── data/                         # Auto-created persistent SQLite storage (git-ignored)
├── public/
│   ├── 404.html
│   ├── index.html
│   ├── events.html
│   ├── event-details.html
│   ├── register.html
│   ├── confirmation.html
│   ├── lookup.html
│   ├── admin-login.html
│   ├── admin-dashboard.html
│   ├── admin-events.html
│   ├── admin-registrations.html
│   ├── css/
│   │   ├── style.css
│   │   └── admin.css
│   └── js/
│       ├── main.js
│       ├── events.js
│       ├── registration.js
│       ├── lookup.js
│       └── admin.js
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   │   └── env.js
│   ├── controllers/
│   │   ├── publicController.js
│   │   └── adminController.js
│   ├── database/
│   │   ├── db.js
│   │   └── seed.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── csrf.js
│   │   ├── errorHandler.js
│   │   └── rateLimiters.js
│   ├── routes/
│   │   ├── publicRoutes.js
│   │   └── adminRoutes.js
│   ├── services/
│   │   ├── adminService.js
│   │   ├── eventService.js
│   │   └── registrationService.js
│   ├── utils/
│   │   ├── errors.js
│   │   └── sanitize.js
│   └── validators/
│       ├── eventValidator.js
│       └── registrationValidator.js
└── tests/
    ├── testHelper.js
    ├── public.test.js
    ├── admin.test.js
    └── persistence.test.js
```

---

## Installation & Setup

1. **Navigate to the project directory**:
   ```bash
   cd CodeAlpha_ERS
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment & Admin Account Setup**:
   Copy `.env.example` to `.env`:
   - **Windows PowerShell**:
     ```powershell
     Copy-Item .env.example .env
     ```
   - **macOS / Linux / Git Bash**:
     ```bash
     cp .env.example .env
     ```

   Edit `.env` and set **non-placeholder** credentials:
   ```env
   PORT=3000
   NODE_ENV=development
   CORS_ORIGIN=http://localhost:3000
   DB_PATH=./data/ers.db
   SESSION_SECRET=your-long-random-session-secret-at-least-16-chars
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=YourStrongAdminPassword123!
   ```
   > **Note**: The server intentionally refuses to start with a clear setup error if `ADMIN_USERNAME`, `ADMIN_PASSWORD`, or `SESSION_SECRET` are missing or left as placeholders.

4. **Run Locally**:
   ```bash
   npm start
   ```
   For development with auto-restart on file changes:
   ```bash
   npm run dev
   ```
   Then open:
   - **Public Portal**: `http://localhost:3000`
   - **Admin Login**: `http://localhost:3000/admin-login.html`

5. **Run Automated Tests**:
   ```bash
   npm test
   ```
   Tests run against isolated temporary SQLite databases in the OS temp directory (`os.tmpdir()`) and never touch `./data/ers.db`.

---

## API Documentation

### Public Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check for Express server & SQLite database |
| `GET` | `/api/events` | List published events (`search`, `category`, `date`, `status=upcoming\|completed\|all`, `sort`, `page`, `limit`) |
| `GET` | `/api/events/:id` | Get details & live seat availability for a published event |
| `POST` | `/api/events/:id/register` | Register a student inside an atomic SQLite transaction (`201 Created`) |
| `POST` | `/api/registrations/lookup` | Verify `registrationCode` + `email` and return booking details |
| `POST` | `/api/registrations/:code/cancel` | Verify `email` and cancel an upcoming registration, freeing the seat |

### Admin Endpoints (Require Session Cookie + `X-CSRF-Token` for State Changes)
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Authenticate admin (`bcrypt`) and initialize session + CSRF token |
| `POST` | `/api/admin/logout` | Destroy admin session and clear cookie |
| `GET` | `/api/admin/me` | Check current admin session & retrieve CSRF token |
| `GET` | `/api/admin/dashboard` | Retrieve live KPI totals, trends, category summary, and recent activity |
| `GET` | `/api/admin/events` | List all events (including unpublished drafts) |
| `POST` | `/api/admin/events` | Create a new event |
| `GET` | `/api/admin/events/:id` | Get full admin event details and registration counts |
| `PUT` | `/api/admin/events/:id` | Update event details, visibility, or capacity |
| `DELETE` | `/api/admin/events/:id` | Atomically delete an event and its associated registrations |
| `GET` | `/api/admin/registrations` | Search and filter registrations (`search`, `eventId`, `status`, `page`, `limit`) |
| `GET` | `/api/admin/registrations/:id` | View full details of a single registration |
| `PATCH` | `/api/admin/registrations/:id/cancel` | Cancel a student registration as admin |
| `GET` | `/api/admin/registrations/export` | Export filtered registrations as a formula-safe CSV download |

---

## Database Design

SQLite (`./data/ers.db`) runs with `PRAGMA journal_mode = WAL` and `PRAGMA foreign_keys = ON`:
1. **`admins`**: `id`, `username` (UNIQUE), `password_hash`, `created_at`
2. **`events`**: `id`, `title`, `description`, `category`, `event_date`, `start_time`, `venue`, `organizer`, `capacity` (`CHECK > 0`), `registration_deadline`, `is_published`, `created_at`, `updated_at`
3. **`registrations`**: `id`, `registration_code` (UNIQUE), `event_id` (FK -> `events(id) ON DELETE CASCADE`), `full_name`, `email`, `phone`, `institution`, `student_id`, `status` (`confirmed` / `cancelled`), `created_at`

- **Indexes**: `idx_events_date_published`, `idx_events_category`, `idx_registrations_event_status`, `idx_registrations_code`, `idx_registrations_email`, and partial unique index `idx_registrations_active_event_email` enforcing one confirmed registration per `(event_id, lower(email))`.
- **Transactions**: Event registration and cancellation execute inside `BEGIN IMMEDIATE` transactions (`db.transaction(...).immediate()`) to prevent race-condition overbooking.

---

## Security Features

- **Helmet** security headers with strict Content Security Policy (`script-src 'self'`, no inline scripts).
- **Session Hardening**: `httpOnly`, `sameSite: 'lax'`, `secure` in production, and `req.session.regenerate()` on login.
- **CSRF Protection**: Synchronizer token verified via `crypto.timingSafeEqual` on all state-changing admin requests.
- **Rate Limiting**: Dedicated rate limiters on admin login and public registration/lookup routes.
- **Parameterized Queries & Input Sanitization**: All SQL queries use bound parameters; text inputs are sanitized and frontend DOM updates use `textContent`.
- **Error Hygiene**: Centralized error middleware omits stack traces and database internals from API responses.

---

## Future Improvements

- Automated email confirmation delivery via SMTP/Nodemailer
- QR code ticket generation on the confirmation pass for event check-in scanning
- Waitlist queue promotion when confirmed participants cancel
- Role-based multi-organizer accounts

---

## Attribution

Built for **Task 2: Event Registration System** as part of the **CodeAlpha Backend Development Internship**.
