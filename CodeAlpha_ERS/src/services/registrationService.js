const { customAlphabet } = require('nanoid');
const { AppError } = require('../utils/errors');
const { escapeCsvField, sanitizeText } = require('../utils/sanitize');
const { getTodayIsoDate } = require('./eventService');

const generateCodeSuffix = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

function formatRegistrationRow(row, today = getTodayIsoDate()) {
  const canCancel = row.status === 'confirmed' && row.event_date >= today;
  return {
    id: row.id,
    registrationCode: row.registration_code,
    eventId: row.event_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    institution: row.institution,
    studentId: row.student_id,
    status: row.status,
    createdAt: row.created_at,
    canCancel,
    event: {
      id: row.event_id,
      title: row.event_title,
      category: row.event_category,
      eventDate: row.event_date,
      startTime: row.start_time,
      venue: row.venue,
      organizer: row.organizer,
      capacity: row.capacity,
    },
  };
}

class RegistrationService {
  constructor(db) {
    this.db = db;
  }

  _generateUniqueRegistrationCode() {
    const year = new Date().getUTCFullYear();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = `ERS-${year}-${generateCodeSuffix()}`;
      const existing = this.db
        .prepare('SELECT id FROM registrations WHERE registration_code = ?')
        .get(code);
      if (!existing) {
        return code;
      }
    }
    throw new AppError('Could not generate a unique registration ID.', 500, 'CODE_GENERATION_FAILED');
  }

  /**
   * Registers a student inside an IMMEDIATE SQLite transaction to guarantee seat accuracy.
   */
  registerForEvent(eventId, payload) {
    const today = getTodayIsoDate();

    const executeRegistration = this.db.transaction(() => {
      const event = this.db
        .prepare('SELECT * FROM events WHERE id = ? AND is_published = 1')
        .get(eventId);

      if (!event) {
        throw new AppError('Event not found or not open for public registration.', 404, 'EVENT_NOT_FOUND');
      }

      if (event.event_date < today) {
        throw new AppError('Registration is closed because this event has already ended.', 400, 'EVENT_PAST');
      }

      if (event.registration_deadline < today) {
        throw new AppError(
          `Registration deadline (${event.registration_deadline}) has passed for this event.`,
          400,
          'DEADLINE_PASSED'
        );
      }

      const duplicate = this.db
        .prepare(
          `
          SELECT id FROM registrations
          WHERE event_id = ? AND lower(email) = lower(?) AND status = 'confirmed'
        `
        )
        .get(eventId, payload.email);

      if (duplicate) {
        throw new AppError(
          'This email address is already registered for this event.',
          409,
          'DUPLICATE_REGISTRATION'
        );
      }

      const { activeCount } = this.db
        .prepare(
          `SELECT COUNT(*) AS activeCount FROM registrations WHERE event_id = ? AND status = 'confirmed'`
        )
        .get(eventId);

      if (activeCount >= event.capacity) {
        throw new AppError('This event has reached full capacity.', 409, 'EVENT_FULL');
      }

      const registrationCode = this._generateUniqueRegistrationCode();
      const result = this.db
        .prepare(
          `
          INSERT INTO registrations (
            registration_code, event_id, full_name, email, phone, institution, student_id, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed')
        `
        )
        .run(
          registrationCode,
          eventId,
          payload.full_name,
          payload.email,
          payload.phone,
          payload.institution,
          payload.student_id
        );

      const created = this.db
        .prepare(
          `
          SELECT
            r.*,
            e.title AS event_title,
            e.category AS event_category,
            e.event_date,
            e.start_time,
            e.venue,
            e.organizer,
            e.capacity
          FROM registrations r
          JOIN events e ON e.id = r.event_id
          WHERE r.id = ?
        `
        )
        .get(result.lastInsertRowid);

      return {
        registration: formatRegistrationRow(created, today),
        remainingSeats: Math.max(0, event.capacity - (activeCount + 1)),
      };
    });

    return executeRegistration.immediate();
  }

  lookupRegistration({ registration_code, email }) {
    const today = getTodayIsoDate();
    const row = this.db
      .prepare(
        `
        SELECT
          r.*,
          e.title AS event_title,
          e.category AS event_category,
          e.event_date,
          e.start_time,
          e.venue,
          e.organizer,
          e.capacity
        FROM registrations r
        JOIN events e ON e.id = r.event_id
        WHERE r.registration_code = ? AND lower(r.email) = lower(?)
      `
      )
      .get(registration_code, email);

    if (!row) {
      throw new AppError(
        'No registration matched that Registration ID and email address.',
        404,
        'REGISTRATION_NOT_FOUND'
      );
    }

    return formatRegistrationRow(row, today);
  }

  cancelRegistrationByUser({ registration_code, email }) {
    const today = getTodayIsoDate();

    const executeCancel = this.db.transaction(() => {
      const row = this.db
        .prepare(
          `
          SELECT
            r.*,
            e.title AS event_title,
            e.category AS event_category,
            e.event_date,
            e.start_time,
            e.venue,
            e.organizer,
            e.capacity
          FROM registrations r
          JOIN events e ON e.id = r.event_id
          WHERE r.registration_code = ? AND lower(r.email) = lower(?)
        `
        )
        .get(registration_code, email);

      if (!row) {
        throw new AppError(
          'No registration matched that Registration ID and email address.',
          404,
          'REGISTRATION_NOT_FOUND'
        );
      }

      if (row.status === 'cancelled') {
        throw new AppError('This registration is already cancelled.', 400, 'ALREADY_CANCELLED');
      }

      if (row.event_date < today) {
        throw new AppError(
          'Registrations cannot be cancelled after the event has already passed.',
          400,
          'CANNOT_CANCEL_PAST_EVENT'
        );
      }

      this.db
        .prepare(`UPDATE registrations SET status = 'cancelled' WHERE id = ?`)
        .run(row.id);

      const { activeCount } = this.db
        .prepare(
          `SELECT COUNT(*) AS activeCount FROM registrations WHERE event_id = ? AND status = 'confirmed'`
        )
        .get(row.event_id);

      const updated = this.db
        .prepare(
          `
          SELECT
            r.*,
            e.title AS event_title,
            e.category AS event_category,
            e.event_date,
            e.start_time,
            e.venue,
            e.organizer,
            e.capacity
          FROM registrations r
          JOIN events e ON e.id = r.event_id
          WHERE r.id = ?
        `
        )
        .get(row.id);

      return {
        registration: formatRegistrationRow(updated, today),
        availableSeats: Math.max(0, row.capacity - activeCount),
      };
    });

    return executeCancel.immediate();
  }

  _buildAdminRegistrationFilter(query = {}) {
    const search = sanitizeText(query.search || '').toLowerCase();
    const status = sanitizeText(query.status || 'all').toLowerCase();
    const eventId = Number.parseInt(query.eventId, 10);

    const whereClauses = [];
    const params = [];

    if (search) {
      whereClauses.push(
        '(LOWER(r.full_name) LIKE ? OR LOWER(r.email) LIKE ? OR LOWER(r.registration_code) LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    if (Number.isInteger(eventId) && eventId > 0) {
      whereClauses.push('r.event_id = ?');
      params.push(eventId);
    }

    if (status === 'confirmed' || status === 'cancelled') {
      whereClauses.push('r.status = ?');
      params.push(status);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    return { whereSql, params };
  }

  listAdminRegistrations(query = {}) {
    const today = getTodayIsoDate();
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
    const offset = (page - 1) * limit;

    const { whereSql, params } = this._buildAdminRegistrationFilter(query);

    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS total FROM registrations r ${whereSql}`)
      .get(...params);
    const total = Number(totalRow?.total || 0);

    const rows = this.db
      .prepare(
        `
        SELECT
          r.*,
          e.title AS event_title,
          e.category AS event_category,
          e.event_date,
          e.start_time,
          e.venue,
          e.organizer,
          e.capacity
        FROM registrations r
        JOIN events e ON e.id = r.event_id
        ${whereSql}
        ORDER BY r.created_at DESC, r.id DESC
        LIMIT ? OFFSET ?
      `
      )
      .all(...params, limit, offset);

    return {
      registrations: rows.map((row) => formatRegistrationRow(row, today)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  getAdminRegistrationById(id) {
    const today = getTodayIsoDate();
    const row = this.db
      .prepare(
        `
        SELECT
          r.*,
          e.title AS event_title,
          e.category AS event_category,
          e.event_date,
          e.start_time,
          e.venue,
          e.organizer,
          e.capacity
        FROM registrations r
        JOIN events e ON e.id = r.event_id
        WHERE r.id = ?
      `
      )
      .get(id);

    if (!row) {
      throw new AppError('Registration not found.', 404, 'REGISTRATION_NOT_FOUND');
    }

    return formatRegistrationRow(row, today);
  }

  cancelRegistrationByAdmin(id) {
    const executeCancel = this.db.transaction(() => {
      const existing = this.db.prepare('SELECT id, status FROM registrations WHERE id = ?').get(id);
      if (!existing) {
        throw new AppError('Registration not found.', 404, 'REGISTRATION_NOT_FOUND');
      }
      if (existing.status === 'cancelled') {
        throw new AppError('Registration is already cancelled.', 400, 'ALREADY_CANCELLED');
      }

      this.db.prepare(`UPDATE registrations SET status = 'cancelled' WHERE id = ?`).run(id);
    });

    executeCancel();
    return this.getAdminRegistrationById(id);
  }

  exportRegistrationsCsv(query = {}) {
    const { whereSql, params } = this._buildAdminRegistrationFilter(query);

    const rows = this.db
      .prepare(
        `
        SELECT
          r.registration_code,
          r.full_name,
          r.email,
          r.phone,
          r.institution,
          r.student_id,
          e.title AS event_title,
          e.event_date,
          r.status,
          r.created_at
        FROM registrations r
        JOIN events e ON e.id = r.event_id
        ${whereSql}
        ORDER BY r.created_at DESC, r.id DESC
      `
      )
      .all(...params);

    const headers = [
      'Registration ID',
      'Full Name',
      'Email',
      'Phone',
      'Institution',
      'Student ID',
      'Event Title',
      'Event Date',
      'Status',
      'Registered At',
    ];

    const lines = [headers.map(escapeCsvField).join(',')];

    for (const r of rows) {
      lines.push(
        [
          r.registration_code,
          r.full_name,
          r.email,
          r.phone,
          r.institution,
          r.student_id || '',
          r.event_title,
          r.event_date,
          r.status,
          r.created_at,
        ]
          .map(escapeCsvField)
          .join(',')
      );
    }

    return lines.join('\r\n');
  }
}

module.exports = { RegistrationService };
