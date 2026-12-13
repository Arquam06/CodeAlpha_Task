# DineFlow Architecture & Database Design

## 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 18 + Vite + TypeScript + Tailwind + Framer Motion)"]
        UI_CUST["Customer Experience\n(Home, Discovery, Menu, Cart, Checkout, Tracking, Profile)"]
        UI_OWNER["Restaurant Owner Portal\n(Analytics, Menu CRUD, Order Queue, Branding)"]
        UI_DELIV["Delivery Partner Hub\n(Availability, Claim/Pickup/Deliver, Earnings)"]
        UI_ADMIN["Super Admin Console\n(Approvals, Users, Orders, Refunds, Coupons, Moderation, CSV)"]
    end

    subgraph API["Backend API (FastAPI + Python)"]
        MW["CORS & Auth Rate Limiter"]
        SEC["JWT Auth + PBKDF2-SHA256 + RBAC Guards"]
        ROUTERS["Modular Routers\n(auth, restaurants, cart, orders, owner, delivery, admin, uploads, reviews_notifications)"]
        SVC_PAY["Payment Abstraction\n(COD, Development Test Mode, Stripe/Razorpay Ready)"]
        SVC_NOTIF["Persisted Notifications & Activity Audit Logger"]
    end

    subgraph Storage["Persistence & Assets"]
        DB["Relational DB (SQLAlchemy + Alembic)\nSQLite (local dev) / PostgreSQL or Supabase (prod)"]
        FILES["Validated Local Image Storage (/uploads)"]
    end

    Client -->|HTTPS / JSON + Bearer JWT| MW
    MW --> SEC --> ROUTERS
    ROUTERS --> SVC_PAY
    ROUTERS --> SVC_NOTIF
    ROUTERS --> DB
    ROUTERS --> FILES
```

## 2. Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o| customer_profiles : has
    users ||--o{ addresses : saves
    users ||--o{ restaurants : owns
    users ||--o| delivery_partners : operates_as
    users ||--o| carts : maintains
    users ||--o{ notifications : receives
    users ||--o{ activity_logs : performs

    restaurants ||--o{ restaurant_staff : employs
    restaurants ||--o{ menu_items : serves
    restaurants ||--o{ orders : fulfills
    restaurants ||--o{ reviews : receives

    categories ||--o{ menu_items : categorizes
    carts ||--o{ cart_items : contains
    menu_items ||--o{ cart_items : referenced_in

    orders ||--o{ order_items : snapshots
    orders ||--o{ payments : settled_by
    orders ||--o| delivery_assignments : dispatched_via
    orders ||--o| reviews : reviewed_by
    delivery_partners ||--o{ delivery_assignments : completes
```

## 3. Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> placed : Checkout Confirmed
    placed --> accepted : Owner Accepts
    placed --> cancelled : Customer/Owner Cancels
    accepted --> preparing : Kitchen Starts Cooking
    accepted --> cancelled : Customer/Owner Cancels
    preparing --> ready_for_pickup : Kitchen Marks Ready (Auto-assigns Courier)
    preparing --> cancelled : Owner Cancels
    ready_for_pickup --> out_for_delivery : Courier Confirms Pickup
    out_for_delivery --> delivered : Courier Completes Delivery
    delivered --> [*]
    cancelled --> [*]
```
