# SnipLink — Simple URL Shortener (CodeAlpha Task 1)

A full-stack URL shortener built with **Node.js**, **Express.js**, **SQLite (`better-sqlite3`)**, **HTML**, **CSS**, and **JavaScript** for **Task 1** of the CodeAlpha Backend Development Internship.

---

## Features

- **URL Shortening & Redirection**: Converts valid `http://` and `https://` URLs into compact 7-character codes via `nanoid` and redirects via `HTTP 302`.
- **Custom Short Aliases**: Optional human-readable aliases (`3–32` alphanumeric, `-`, `_` characters) with collision (`409 Conflict`) and reserved-route protection.
- **Duplicate URL Reuse**: Automatically detects previously shortened URLs (when no custom alias is specified) and reuses the existing short link instead of cluttering the database.
- **Persistent Click Analytics**: Tracks click counts and `lastAccessedAt` timestamps per link in SQLite (`WAL` mode) with parameterized queries.
- **Responsive SaaS Dashboard**: Clean, modern dashboard with live API/SQLite health indicator, KPI summary cards, search and type filters (`All` / `Custom` / `Auto`), analytics detail modal, copy-to-clipboard actions, and toast notifications.
- **Validation & Centralized Error Handling**: Rejects invalid URLs, unsafe protocols, and malformed payloads with consistent JSON error responses and styled `404` pages.

---

## Tech Stack

- **Backend**: Node.js (`v24.14.1`), Express.js (`^5.1.0`)
- **Database**: SQLite via `better-sqlite3` (`^13.2.0`)
- **Utilities**: `nanoid`, `dotenv`
- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript (`fetch` API)
- **Testing**: `node:test`, `node:assert/strict`, `supertest`

---

## Project Structure

```text
CodeAlpha_URLShortener/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── app.js
│   ├── server.js
│   ├── controllers/
│   │   └── urlController.js
│   ├── db/
│   │   └── database.js
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── models/
│   │   └── urlModel.js
│   ├── routes/
│   │   ├── redirectRoutes.js
│   │   └── urlRoutes.js
│   └── utils/
│       └── urlValidator.js
└── tests/
    └── urlShortener.test.js
```

---

## Setup Instructions

1. **Clone the repository and enter the project folder**:
   ```bash
   cd CodeAlpha_URLShortener
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Copy `.env.example` to `.env` and adjust values if needed:
   ```bash
   cp .env.example .env
   ```
   Default `.env`:
   ```env
   PORT=3000
   BASE_URL=http://localhost:3000
   DB_PATH=./data/shortener.db
   ```

4. **Start the server**:
   ```bash
   npm start
   ```
   Or run in watch mode during development:
   ```bash
   npm run dev
   ```

5. **Open the dashboard**:
   Visit `http://localhost:3000` in your browser. The SQLite database (`./data/shortener.db`) and `urls` table are created automatically on startup.

6. **Run automated tests**:
   ```bash
   npm test
   ```

---

## API Documentation

### 1. Health Check
- **GET** `/api/health`
- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-12-05T04:30:00.000Z"
  }
  ```

### 2. Shorten a URL
- **POST** `/api/urls`
- **Request Body**:
  ```json
  {
    "originalUrl": "https://example.com/some/long/path",
    "customAlias": "my-link"
  }
  ```
  *(Note: `customAlias` is optional.)*
- **Responses**:
  - `201 Created` when a new short link or custom alias is created (`"reused": false`).
  - `200 OK` when an existing short link is reused for a duplicate URL (`"reused": true`).
  - `400 Bad Request` for missing/invalid URLs or invalid/reserved aliases.
  - `409 Conflict` if the requested `customAlias` is already taken.

### 3. List All Shortened URLs & Summary Analytics
- **GET** `/api/urls`
- **Response (`200 OK`)**:
  ```json
  {
    "urls": [
      {
        "id": 1,
        "shortCode": "my-link",
        "shortUrl": "http://localhost:3000/my-link",
        "originalUrl": "https://example.com/some/long/path",
        "isCustom": true,
        "clicks": 3,
        "lastAccessedAt": "2026-12-05T04:35:00.000Z",
        "createdAt": "2026-12-05T04:30:00.000Z"
      }
    ],
    "summary": {
      "totalLinks": 1,
      "totalClicks": 3,
      "customLinks": 1
    }
  }
  ```

### 4. Get Single Link Analytics
- **GET** `/api/urls/:code`
- **Responses**:
  - `200 OK` with link metadata and click statistics.
  - `404 Not Found` if `:code` does not exist.

### 5. Delete a Short URL
- **DELETE** `/api/urls/:code`
- **Responses**:
  - `200 OK` `{ "message": "Short URL deleted successfully.", "shortCode": "..." }`
  - `404 Not Found` if `:code` does not exist.

### 6. Redirect to Original URL
- **GET** `/:code`
- **Responses**:
  - `302 Found` redirecting (`Location` header) to the original URL while incrementing `clicks`.
  - `404 Not Found` if `:code` does not exist.

---

## Screenshots

> Add screenshots of your running dashboard (`http://localhost:3000`) here before final internship submission:
> - **Dashboard Overview**: `docs/screenshots/dashboard.png`
> - **Custom Alias & Duplicate Reuse Result**: `docs/screenshots/shorten-result.png`
> - **Link Analytics Modal**: `docs/screenshots/analytics-modal.png`
