const bcrypt = require('bcrypt');

/**
 * Ensures the configured initial admin user exists in SQLite with a bcrypt password hash.
 */
async function ensureAdminAccount(db, { adminUsername, adminPassword }) {
  const existing = db
    .prepare('SELECT id, username, password_hash FROM admins WHERE username = ?')
    .get(adminUsername);

  if (existing) {
    const matches = await bcrypt.compare(adminPassword, existing.password_hash);
    if (!matches) {
      const updatedHash = await bcrypt.hash(adminPassword, 10);
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(updatedHash, existing.id);
    }
    return { id: existing.id, username: existing.username };
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const result = db
    .prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)')
    .run(adminUsername, passwordHash);

  return { id: result.lastInsertRowid, username: adminUsername };
}

/**
 * Computes an ISO YYYY-MM-DD string offset by `days` from today (UTC).
 */
function offsetIsoDate(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Seeds realistic initial events only when the events table is completely empty.
 */
function seedInitialEventsIfEmpty(db) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  if (count > 0) {
    return 0;
  }

  const sampleEvents = [
    {
      title: 'Full-Stack Node.js & SQLite Architecture Workshop',
      description:
        'Hands-on technical workshop covering REST API design, SQLite transactions, session security, and production-ready Express.js backend patterns.',
      category: 'Workshop',
      event_date: offsetIsoDate(7),
      start_time: '10:00',
      venue: 'Innovation Auditorium, Block A',
      organizer: 'Department of Computer Science',
      capacity: 80,
      registration_deadline: offsetIsoDate(6),
      is_published: 1,
    },
    {
      title: 'Annual Campus Tech & AI Symposium 2026',
      description:
        'Keynote sessions, live system design panels, and industry Q&A exploring scalable backend engineering and applied machine intelligence.',
      category: 'Conference',
      event_date: offsetIsoDate(14),
      start_time: '09:30',
      venue: 'Main Convention Hall',
      organizer: 'ACM Student Chapter',
      capacity: 150,
      registration_deadline: offsetIsoDate(12),
      is_published: 1,
    },
    {
      title: 'CodeSprint 24-Hour Campus Hackathon',
      description:
        'Collaborate with student developers, designers, and mentors to prototype real-world civic and campus web solutions in 24 hours.',
      category: 'Hackathon',
      event_date: offsetIsoDate(21),
      start_time: '08:30',
      venue: 'Engineering Design Studio',
      organizer: 'Developer Student Club',
      capacity: 100,
      registration_deadline: offsetIsoDate(18),
      is_published: 1,
    },
    {
      title: 'Cloud Security & API Hardening Seminar',
      description:
        'Learn practical techniques for authentication, rate limiting, CSRF defense, and preventing SQL injection in modern web services.',
      category: 'Seminar',
      event_date: offsetIsoDate(28),
      start_time: '14:00',
      venue: 'Seminar Room 302',
      organizer: 'Cybersecurity Guild',
      capacity: 60,
      registration_deadline: offsetIsoDate(26),
      is_published: 1,
    },
    {
      title: 'UI/UX Design Systems & Accessibility Meetup',
      description:
        'Practical design critique and frontend accessibility walkthrough for building crisp, responsive dashboards without bloat.',
      category: 'Networking',
      event_date: offsetIsoDate(35),
      start_time: '16:00',
      venue: 'Creative Commons Lab',
      organizer: 'Design & Product Collective',
      capacity: 45,
      registration_deadline: offsetIsoDate(33),
      is_published: 1,
    },
    {
      title: 'Open Source Contribution Bootcamp',
      description:
        'Completed introductory bootcamp covering Git workflows, issue triage, writing unit tests, and submitting clean pull requests.',
      category: 'Workshop',
      event_date: offsetIsoDate(-10),
      start_time: '11:00',
      venue: 'Central Library Lab 2',
      organizer: 'Open Source Society',
      capacity: 50,
      registration_deadline: offsetIsoDate(-12),
      is_published: 1,
    },
  ];

  const insert = db.prepare(`
    INSERT INTO events (
      title, description, category, event_date, start_time,
      venue, organizer, capacity, registration_deadline, is_published
    ) VALUES (
      @title, @description, @category, @event_date, @start_time,
      @venue, @organizer, @capacity, @registration_deadline, @is_published
    )
  `);

  const insertAll = db.transaction((rows) => {
    for (const row of rows) {
      insert.run(row);
    }
  });

  insertAll(sampleEvents);
  return sampleEvents.length;
}

module.exports = { ensureAdminAccount, seedInitialEventsIfEmpty };
