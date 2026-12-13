# DineFlow — Smart Restaurant Ecosystem

> **Good Food. Smooth Experience.**

DineFlow is a full-stack, multi-restaurant food ordering, kitchen operations, delivery dispatch, and platform governance ecosystem built with **FastAPI**, **SQLAlchemy**, **Alembic**, **React 18**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and **Recharts**.

---

## Key Features

### Customer Experience
- **Storefront & Discovery**: Curated homepage with location selector, live search, food categories, trending dishes, promotional offers, recommended kitchens, and verified customer testimonials.
- **Multi-Filter Restaurant Discovery**: Filter by search keyword, area (`Downtown`, `Midtown`), cuisine, dietary preference (`Veg Only` / `Non-Veg`), price tier (`$`, `$$`, `$$$`), minimum rating, open-now status, and sorting (`Top Rated`, `Fastest Delivery`, `Lowest Delivery Fee`, `A–Z`).
- **Restaurant Menu & Reviews**: Category tabs, veg/non-veg filters, dish search, quantity controls, and verified customer reviews.
- **Persistent Cart & Conflict Protection**: Server-persisted cart with restaurant-specific validation (prompts before replacing items from a different restaurant).
- **Checkout & Payment Abstraction**: Saved & new delivery addresses, coupon code validation (`DINE20`, `FREEDEL5`), Cash on Delivery, and clearly labelled **Online Payment (Development Test Mode)** with simulated failure handling, transaction references, and payment history (never stores raw card details; ready for Stripe/Razorpay credentials).
- **Live Order Tracking & Reviews**: 7-state backend lifecycle (`placed` → `accepted` → `preparing` → `ready_for_pickup` → `out_for_delivery` → `delivered`, plus `cancelled` with refund status), reorder support, and verified post-delivery star reviews.

### Restaurant Owner Portal (`/owner`)
- **Real-Time Analytics**: Total orders, today's revenue, total revenue, pending/completed counts, daily revenue trend chart, and top ordered dishes chart.
- **Order Queue Management**: Accept orders, reject with reason, advance through `preparing` and `ready_for_pickup` (auto-assigns available delivery partners).
- **Full Menu CRUD**: Create, edit, delete dishes, toggle availability, veg/non-veg tags, popular/recommended badges, and validated image uploads.
- **Restaurant Profile**: Update description, cuisine, delivery fee, minimum order, operating hours, open/closed toggle, logo, and cover banner.

### Delivery Partner Hub (`/delivery`)
- **Availability & Stats**: Online/offline toggle, active assignments, completed deliveries, rating, and estimated earnings.
- **Authorized Dispatch**: View pickup kitchen, delivery address, and authorized customer contact info; claim ready orders, confirm pickup (`out_for_delivery`), and mark `delivered` (auto-settling COD payments).

### Super Admin Console (`/admin`)
- **Platform Analytics & CSV Export**: Ecosystem KPIs, date-windowed revenue & restaurant performance charts, activity audit logs, and downloadable CSV orders report.
- **Governance & Moderation**: Approve/reject/suspend restaurants, search/filter users, change roles or suspend accounts, search orders and process refunds, manage categories and coupons, moderate reviews, and edit platform settings.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Recharts, React Router v6
- **Backend**: Python 3.14, FastAPI, SQLAlchemy 2.x, Alembic, Pydantic Settings, PyJWT, Pillow, PBKDF2-SHA256 password hashing
- **Database**: SQLite out of the box locally (`dineflow.db`), seamlessly switchable to PostgreSQL or Supabase via `DATABASE_URL`

---

## Project Folder Structure

```text
CodeAlpha_RMS/
├── .env.example
├── README.md
├── docs/
│   ├── ARCHITECTURE.md          # System architecture, ER diagram & order state machine
│   ├── API_REFERENCE.md         # Complete REST API endpoint reference
│   └── screenshots/             # Verified screenshots of the running application
├── backend/
│   ├── alembic/                 # Alembic migration scripts
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── tests/
│   │   └── test_dineflow_api.py # Automated pytest API, RBAC, lifecycle & upload tests
│   ├── uploads/
│   │   └── seed/                # Curated local food & bistro photography
│   └── app/
│       ├── main.py              # FastAPI app, CORS, rate limiter, static uploads
│       ├── seed.py              # Reproducible idempotent database seeder
│       ├── core/                # Settings & JWT/PBKDF2 security dependencies
│       ├── db/                  # SQLAlchemy engine & session management
│       ├── models/              # Normalized relational database models
│       ├── schemas/             # Pydantic v2 request/response schemas
│       ├── services/            # Payment abstraction, notifications, audit logger
│       └── routers/             # Modular API routers per domain & role
└── frontend/
    ├── package.json
    ├── tailwind.config.js
    ├── vite.config.ts
    └── src/
        ├── context/             # AuthContext, CartContext, ToastContext
        ├── services/            # Typed API client & media URL resolver
        ├── components/          # BrandLogo, Navbar, CartDrawer, Cards, Footer
        └── pages/               # Customer, Owner, Delivery, and Admin views
```

---

## Installation & Setup

### 1. Environment Configuration
Copy `.env.example` to `backend/.env` (optional for local development — sensible SQLite & test-mode defaults are built in):
```bash
cp .env.example backend/.env
```
For PostgreSQL or Supabase, set `DATABASE_URL` in `backend/.env`:
```env
DATABASE_URL=postgresql+psycopg://postgres:your-password@db.your-project.supabase.co:5432/postgres
```

### 2. Backend Setup, Migrations & Seeding
```bash
cd backend
python -m venv --system-site-packages .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
alembic upgrade head
python -m app.seed
```

### 3. Run the Backend API
```bash
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Base: `http://127.0.0.1:8000/api/v1`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### 4. Frontend Setup & Run
```bash
cd frontend
npm install
npm run dev
```
- Application URL: `http://localhost:5173` (Vite proxies `/api` and `/uploads` to `127.0.0.1:8000`).

---

## Demo Accounts

All seeded accounts share the password **`DineFlow@2026`** (also available via Quick-Fill buttons on `/auth`):

| Role | Email | Portal Route |
|---|---|---|
| Customer | `customer@dineflow.app` | `/` · `/restaurants` · `/orders` · `/profile` |
| Restaurant Owner | `owner@dineflow.app` | `/owner` |
| Delivery Partner | `delivery@dineflow.app` | `/delivery` |
| Super Admin | `admin@dineflow.app` | `/admin` |

Promo coupon codes seeded for checkout testing: **`DINE20`** (20% off orders `$18+`, up to `$8`) and **`FREEDEL5`** (`$5` off orders `$25+`).

---

## Testing & Verification

### Backend Automated Test Suite (`pytest`)
```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
Covers public discovery & filters, registration & password reset, restaurant cart conflicts (`409`), coupon validation, payment failure handling (`402`), end-to-end 7-step order lifecycle, verified reviews, upload validation, owner CRUD, and admin governance.

### Frontend Production Build
```bash
cd frontend
npm run build
```

---

## Documentation & Screenshots

- **Architecture, ER Diagram & Order State Machine**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **REST API Reference**: [docs/API_REFERENCE.md](docs/API_REFERENCE.md)

### Application Screenshots
| Storefront Homepage | Restaurant Menu & Reviews |
|---|---|
| ![Homepage](docs/screenshots/01-homepage.png) | ![Restaurant Menu](docs/screenshots/02-restaurant-menu.png) |

| Order Confirmation | Restaurant Owner Portal |
|---|---|
| ![Order Confirmation](docs/screenshots/03-order-confirmation.png) | ![Owner Dashboard](docs/screenshots/04-owner-dashboard.png) |

| Delivery Partner Hub | Super Admin Console |
|---|---|
| ![Delivery Hub](docs/screenshots/05-delivery-hub.png) | ![Admin Console](docs/screenshots/06-admin-console.png) |

---

## Future Enhancements
- Real-time WebSocket / Server-Sent Events push updates for kitchen displays and live map courier coordinates.
- Live Stripe / Razorpay webhook signature verification in production environments.
- Multi-branch restaurant franchise support and shift scheduling for kitchen staff.
