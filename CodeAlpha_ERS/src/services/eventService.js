const { AppError } = require('../utils/errors');
const { sanitizeText } = require('../utils/sanitize');

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function computeRegistrationStatus(eventRow, confirmedCount, today) {
  if (eventRow.event_date < today) return 'Completed';
  if (eventRow.registration_deadline < today) return 'Closed';
  if (confirmedCount >= eventRow.capacity) return 'Full';
  return 'Open';
}

function formatEventRow(row, today = getTodayIsoDate()) {
  const confirmedCount = Number(row.confirmed_count || 0);
  const cancelledCount = Number(row.cancelled_count || 0);
  const availableSeats = Math.max(0, row.capacity - confirmedCount);
  const isPast = row.event_date < today;
  const isDeadlinePassed = row.registration_deadline < today;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    eventDate: row.event_date,
    startTime: row.start_time,
    venue: row.venue,
    organizer: row.organizer,
    capacity: row.capacity,
    confirmedCount,
    cancelledCount,
    availableSeats,
    registrationDeadline: row.registration_deadline,
    isPublished: Boolean(row.is_published),
    isPast,
    isDeadlinePassed,
    registrationStatus: computeRegistrationStatus(row, confirmedCount, today),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

class EventService {
  constructor(db) {
    this.db = db;
  }

  listPublicEvents(query = {}) {
    const today = getTodayIsoDate();
    const search = sanitizeText(query.search || '').toLowerCase();
    const category = sanitizeText(query.category || '');
    const date = sanitizeText(query.date || '');
    const status = sanitizeText(query.status || 'all').toLowerCase();
    const sort = query.sort === 'date_desc' ? 'DESC' : 'ASC';
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 50));
    const offset = (page - 1) * limit;

    const whereClauses = ['e.is_published = 1'];
    const params = [];

    if (search) {
      whereClauses.push(
        '(LOWER(e.title) LIKE ? OR LOWER(e.description) LIKE ? OR LOWER(e.venue) LIKE ? OR LOWER(e.organizer) LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    if (category && category !== 'all') {
      whereClauses.push('e.category = ?');
      params.push(category);
    }

    if (date) {
      whereClauses.push('e.event_date = ?');
      params.push(date);
    }

    if (status === 'upcoming') {
      whereClauses.push('e.event_date >= ?');
      params.push(today);
    } else if (status === 'completed') {
      whereClauses.push('e.event_date < ?');
      params.push(today);
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS total FROM events e ${whereSql}`)
      .get(...params);
    const total = Number(totalRow?.total || 0);

    const rows = this.db
      .prepare(
        `
        SELECT
          e.*,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        ${whereSql}
        GROUP BY e.id
        ORDER BY e.event_date ${sort}, e.start_time ${sort}, e.id DESC
        LIMIT ? OFFSET ?
      `
      )
      .all(...params, limit, offset);

    const categories = this.db
      .prepare(
        `
        SELECT category, COUNT(*) AS count
        FROM events
        WHERE is_published = 1
        GROUP BY category
        ORDER BY category ASC
      `
      )
      .all();

    return {
      events: rows.map((row) => formatEventRow(row, today)),
      categories,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  getPublicEventById(id) {
    const today = getTodayIsoDate();
    const row = this.db
      .prepare(
        `
        SELECT
          e.*,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        WHERE e.id = ? AND e.is_published = 1
        GROUP BY e.id
      `
      )
      .get(id);

    if (!row) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    return formatEventRow(row, today);
  }

  listAdminEvents(query = {}) {
    const today = getTodayIsoDate();
    const search = sanitizeText(query.search || '').toLowerCase();
    const category = sanitizeText(query.category || '');
    const status = sanitizeText(query.status || 'all').toLowerCase();
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 50));
    const offset = (page - 1) * limit;

    const whereClauses = [];
    const params = [];

    if (search) {
      whereClauses.push('(LOWER(e.title) LIKE ? OR LOWER(e.venue) LIKE ? OR LOWER(e.organizer) LIKE ?)');
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    if (category && category !== 'all') {
      whereClauses.push('e.category = ?');
      params.push(category);
    }

    if (status === 'upcoming') {
      whereClauses.push('e.event_date >= ?');
      params.push(today);
    } else if (status === 'completed') {
      whereClauses.push('e.event_date < ?');
      params.push(today);
    } else if (status === 'published') {
      whereClauses.push('e.is_published = 1');
    } else if (status === 'draft') {
      whereClauses.push('e.is_published = 0');
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS total FROM events e ${whereSql}`)
      .get(...params);
    const total = Number(totalRow?.total || 0);

    const rows = this.db
      .prepare(
        `
        SELECT
          e.*,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_count,
          COUNT(CASE WHEN r.status = 'cancelled' THEN 1 END) AS cancelled_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        ${whereSql}
        GROUP BY e.id
        ORDER BY e.event_date DESC, e.id DESC
        LIMIT ? OFFSET ?
      `
      )
      .all(...params, limit, offset);

    return {
      events: rows.map((row) => formatEventRow(row, today)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  getAdminEventById(id) {
    const today = getTodayIsoDate();
    const row = this.db
      .prepare(
        `
        SELECT
          e.*,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_count,
          COUNT(CASE WHEN r.status = 'cancelled' THEN 1 END) AS cancelled_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        WHERE e.id = ?
        GROUP BY e.id
      `
      )
      .get(id);

    if (!row) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    return formatEventRow(row, today);
  }

  createEvent(data) {
    const result = this.db
      .prepare(
        `
        INSERT INTO events (
          title, description, category, event_date, start_time,
          venue, organizer, capacity, registration_deadline, is_published
        ) VALUES (
          @title, @description, @category, @event_date, @start_time,
          @venue, @organizer, @capacity, @registration_deadline, @is_published
        )
      `
      )
      .run(data);

    return this.getAdminEventById(result.lastInsertRowid);
  }

  updateEvent(id, data) {
    const runUpdate = this.db.transaction(() => {
      const existing = this.db.prepare('SELECT id FROM events WHERE id = ?').get(id);
      if (!existing) {
        throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
      }

      const { activeCount } = this.db
        .prepare(
          `SELECT COUNT(*) AS activeCount FROM registrations WHERE event_id = ? AND status = 'confirmed'`
        )
        .get(id);

      if (data.capacity < activeCount) {
        throw new AppError(
          `Cannot reduce capacity to ${data.capacity} because ${activeCount} confirmed registration(s) already exist.`,
          400,
          'CAPACITY_BELOW_REGISTRATIONS'
        );
      }

      this.db
        .prepare(
          `
          UPDATE events
          SET
            title = @title,
            description = @description,
            category = @category,
            event_date = @event_date,
            start_time = @start_time,
            venue = @venue,
            organizer = @organizer,
            capacity = @capacity,
            registration_deadline = @registration_deadline,
            is_published = @is_published,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = @id
        `
        )
        .run({ ...data, id });
    });

    runUpdate();
    return this.getAdminEventById(id);
  }

  deleteEvent(id) {
    const runDelete = this.db.transaction(() => {
      const existing = this.db.prepare('SELECT id, title FROM events WHERE id = ?').get(id);
      if (!existing) {
        throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
      }

      const { regCount } = this.db
        .prepare('SELECT COUNT(*) AS regCount FROM registrations WHERE event_id = ?')
        .get(id);

      this.db.prepare('DELETE FROM registrations WHERE event_id = ?').run(id);
      this.db.prepare('DELETE FROM events WHERE id = ?').run(id);

      return {
        deleted: true,
        id,
        title: existing.title,
        removedRegistrations: regCount,
      };
    });

    return runDelete();
  }
}

module.exports = { EventService, getTodayIsoDate };
