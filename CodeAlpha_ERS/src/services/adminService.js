const bcrypt = require('bcrypt');
const { AppError } = require('../utils/errors');
const { getTodayIsoDate } = require('./eventService');

class AdminService {
  constructor(db) {
    this.db = db;
  }

  async authenticate(username, password) {
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      throw new AppError('Username and password are required.', 400, 'VALIDATION_ERROR');
    }

    const admin = this.db
      .prepare('SELECT id, username, password_hash FROM admins WHERE username = ?')
      .get(username.trim());

    if (!admin) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    const matches = await bcrypt.compare(password, admin.password_hash);
    if (!matches) {
      throw new AppError('Invalid username or password.', 401, 'INVALID_CREDENTIALS');
    }

    return {
      id: admin.id,
      username: admin.username,
    };
  }

  getDashboardAnalytics() {
    const today = getTodayIsoDate();

    const eventStats = this.db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_events,
          COALESCE(SUM(CASE WHEN event_date >= ? THEN 1 ELSE 0 END), 0) AS upcoming_events,
          COALESCE(SUM(CASE WHEN event_date < ? THEN 1 ELSE 0 END), 0) AS completed_events,
          COALESCE(SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END), 0) AS published_events
        FROM events
      `
      )
      .get(today, today);

    const regStats = this.db
      .prepare(
        `
        SELECT
          COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0) AS total_registrations,
          COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_registrations
        FROM registrations
      `
      )
      .get();

    const seatStats = this.db
      .prepare(
        `
        SELECT
          COALESCE(SUM(MAX(0, e.capacity - COALESCE(c.confirmed_count, 0))), 0) AS available_seats
        FROM events e
        LEFT JOIN (
          SELECT event_id, COUNT(*) AS confirmed_count
          FROM registrations
          WHERE status = 'confirmed'
          GROUP BY event_id
        ) c ON c.event_id = e.id
        WHERE e.event_date >= ? AND e.is_published = 1
      `
      )
      .get(today);

    const recentRegistrations = this.db
      .prepare(
        `
        SELECT
          r.id,
          r.registration_code,
          r.full_name,
          r.email,
          r.institution,
          r.status,
          r.created_at,
          e.id AS event_id,
          e.title AS event_title
        FROM registrations r
        JOIN events e ON e.id = r.event_id
        ORDER BY r.created_at DESC, r.id DESC
        LIMIT 8
      `
      )
      .all()
      .map((r) => ({
        id: r.id,
        registrationCode: r.registration_code,
        fullName: r.full_name,
        email: r.email,
        institution: r.institution,
        status: r.status,
        createdAt: r.created_at,
        eventId: r.event_id,
        eventTitle: r.event_title,
      }));

    const upcomingEvents = this.db
      .prepare(
        `
        SELECT
          e.id,
          e.title,
          e.category,
          e.event_date,
          e.start_time,
          e.venue,
          e.capacity,
          e.is_published,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_count
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        WHERE e.event_date >= ?
        GROUP BY e.id
        ORDER BY e.event_date ASC, e.start_time ASC
        LIMIT 6
      `
      )
      .all(today)
      .map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        eventDate: e.event_date,
        startTime: e.start_time,
        venue: e.venue,
        capacity: e.capacity,
        confirmedCount: e.confirmed_count,
        availableSeats: Math.max(0, e.capacity - e.confirmed_count),
        isPublished: Boolean(e.is_published),
      }));

    const registrationTrends = this.db
      .prepare(
        `
        SELECT
          substr(created_at, 1, 10) AS date,
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
          SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
        FROM registrations
        GROUP BY substr(created_at, 1, 10)
        ORDER BY date ASC
        LIMIT 14
      `
      )
      .all();

    const categorySummary = this.db
      .prepare(
        `
        SELECT
          e.category,
          COUNT(DISTINCT e.id) AS event_count,
          COALESCE(SUM(e.capacity), 0) AS total_capacity,
          COUNT(CASE WHEN r.status = 'confirmed' THEN 1 END) AS confirmed_registrations
        FROM events e
        LEFT JOIN registrations r ON r.event_id = e.id
        GROUP BY e.category
        ORDER BY confirmed_registrations DESC, event_count DESC, e.category ASC
      `
      )
      .all()
      .map((row) => ({
        category: row.category,
        eventCount: row.event_count,
        totalCapacity: row.total_capacity,
        confirmedRegistrations: row.confirmed_registrations,
      }));

    return {
      stats: {
        totalEvents: Number(eventStats.total_events || 0),
        upcomingEvents: Number(eventStats.upcoming_events || 0),
        completedEvents: Number(eventStats.completed_events || 0),
        publishedEvents: Number(eventStats.published_events || 0),
        totalRegistrations: Number(regStats.total_registrations || 0),
        cancelledRegistrations: Number(regStats.cancelled_registrations || 0),
        availableSeats: Number(seatStats.available_seats || 0),
      },
      recentRegistrations,
      upcomingEvents,
      registrationTrends,
      categorySummary,
    };
  }
}

module.exports = { AdminService };
