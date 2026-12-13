import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

/**
 * Opens (or creates) a SQLite database at the given path and ensures the schema exists.
 * @param {string} dbPath - File path for SQLite storage or ':memory:'.
 * @returns {import('better-sqlite3').Database} Initialized database instance.
 */
export function initDatabase(dbPath = process.env.DB_PATH || './data/shortener.db') {
  if (dbPath !== ':memory:') {
    const resolvedDir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(resolvedDir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS urls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      short_code TEXT NOT NULL UNIQUE,
      original_url TEXT NOT NULL,
      is_custom INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      last_accessed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE INDEX IF NOT EXISTS idx_urls_short_code ON urls (short_code);
    CREATE INDEX IF NOT EXISTS idx_urls_original_url ON urls (original_url);
  `);

  return db;
}
