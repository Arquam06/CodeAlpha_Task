/**
 * Data access layer for shortened URL records using parameterized SQLite queries.
 */
export class UrlModel {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
    this.statements = {
      findByCode: db.prepare(`
        SELECT id, short_code, original_url, is_custom, clicks, last_accessed_at, created_at
        FROM urls
        WHERE short_code = ?
      `),
      findReusableByOriginalUrl: db.prepare(`
        SELECT id, short_code, original_url, is_custom, clicks, last_accessed_at, created_at
        FROM urls
        WHERE original_url = ? AND is_custom = 0
        ORDER BY id DESC
        LIMIT 1
      `),
      insert: db.prepare(`
        INSERT INTO urls (short_code, original_url, is_custom)
        VALUES (?, ?, ?)
      `),
      findById: db.prepare(`
        SELECT id, short_code, original_url, is_custom, clicks, last_accessed_at, created_at
        FROM urls
        WHERE id = ?
      `),
      listAll: db.prepare(`
        SELECT id, short_code, original_url, is_custom, clicks, last_accessed_at, created_at
        FROM urls
        ORDER BY created_at DESC, id DESC
      `),
      incrementClicks: db.prepare(`
        UPDATE urls
        SET clicks = clicks + 1,
            last_accessed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE short_code = ?
      `),
      deleteByCode: db.prepare(`
        DELETE FROM urls
        WHERE short_code = ?
      `),
      getSummaryStats: db.prepare(`
        SELECT
          COUNT(*) AS total_links,
          COALESCE(SUM(clicks), 0) AS total_clicks,
          COALESCE(SUM(CASE WHEN is_custom = 1 THEN 1 ELSE 0 END), 0) AS custom_links
        FROM urls
      `),
      ping: db.prepare('SELECT 1 AS ok'),
    };
  }

  /**
   * Checks database connectivity.
   * @returns {boolean}
   */
  healthCheck() {
    const row = this.statements.ping.get();
    return row?.ok === 1;
  }

  /**
   * Finds a URL record by its short code.
   * @param {string} shortCode
   */
  findByCode(shortCode) {
    return this.statements.findByCode.get(shortCode) || null;
  }

  /**
   * Finds an existing non-custom short URL for the given normalized original URL.
   * @param {string} originalUrl
   */
  findReusableByOriginalUrl(originalUrl) {
    return this.statements.findReusableByOriginalUrl.get(originalUrl) || null;
  }

  /**
   * Inserts a new shortened URL record and returns the created row.
   * @param {{ shortCode: string, originalUrl: string, isCustom?: boolean }} params
   */
  create({ shortCode, originalUrl, isCustom = false }) {
    const result = this.statements.insert.run(shortCode, originalUrl, isCustom ? 1 : 0);
    return this.statements.findById.get(result.lastInsertRowid);
  }

  /**
   * Lists all URLs ordered from newest to oldest, along with aggregate analytics.
   */
  listAll() {
    const items = this.statements.listAll.all();
    const summary = this.statements.getSummaryStats.get();
    return { items, summary };
  }

  /**
   * Atomically increments click count and updates last_accessed_at for a short code.
   * @param {string} shortCode
   * @returns {boolean} True if a row was updated.
   */
  incrementClicks(shortCode) {
    const result = this.statements.incrementClicks.run(shortCode);
    return result.changes > 0;
  }

  /**
   * Deletes a shortened URL by its short code.
   * @param {string} shortCode
   * @returns {boolean} True if a row was deleted.
   */
  deleteByCode(shortCode) {
    const result = this.statements.deleteByCode.run(shortCode);
    return result.changes > 0;
  }
}
