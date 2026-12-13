const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

/**
 * Opens or creates the SQLite database, enforces foreign keys, and runs schema migrations.
 */
function initializeDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const resolvedDir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(resolvedDir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      event_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      organizer TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity > 0),
      registration_deadline TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_code TEXT NOT NULL UNIQUE,
      event_id INTEGER NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      institution TEXT NOT NULL,
      student_id TEXT,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_events_date_published
      ON events (is_published, event_date);

    CREATE INDEX IF NOT EXISTS idx_events_category
      ON events (category);

    CREATE INDEX IF NOT EXISTS idx_registrations_event_status
      ON registrations (event_id, status);

    CREATE INDEX IF NOT EXISTS idx_registrations_code
      ON registrations (registration_code);

    CREATE INDEX IF NOT EXISTS idx_registrations_email
      ON registrations (lower(email));

    CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_active_event_email
      ON registrations (event_id, lower(email))
      WHERE status = 'confirmed';
  `);

  return db;
}

module.exports = { initializeDatabase };
