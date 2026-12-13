const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const { initializeDatabase } = require('../src/database/db');
const { ensureAdminAccount } = require('../src/database/seed');
const { createApp } = require('../src/app');
const { loadConfig } = require('../src/config/env');
const { offsetDate } = require('./testHelper');

describe('SQLite Persistence & Configuration Safety', () => {
  test('loadConfig throws clear setup error when required env vars are missing', () => {
    expect(() => loadConfig({})).toThrow(/Missing required environment variable/);
    expect(() =>
      loadConfig({
        ADMIN_USERNAME: 'admin',
        ADMIN_PASSWORD: 'replace-with-a-strong-admin-password',
        SESSION_SECRET: 'replace-with-a-long-random-session-secret',
      })
    ).toThrow(/ADMIN_PASSWORD/);
  });

  test('events and registrations persist across database close and server restart', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-persist-'));
    const dbPath = path.join(tempDir, 'persist.db');
    const config = {
      port: 0,
      nodeEnv: 'test',
      isProduction: false,
      corsOrigin: 'http://localhost:3000',
      dbPath,
      sessionSecret: 'persist-test-session-secret-123456',
      adminUsername: 'persistadmin',
      adminPassword: 'PersistPassword123!',
    };

    try {
      // Session 1: Create event & register attendee
      let db = initializeDatabase(dbPath);
      await ensureAdminAccount(db, config);
      let app = createApp({ db, config });

      const agent = request.agent(app);
      const loginRes = await agent
        .post('/api/admin/login')
        .send({ username: 'persistadmin', password: 'PersistPassword123!' });
      const { csrfToken } = loginRes.body;

      const evRes = await agent
        .post('/api/admin/events')
        .set('X-CSRF-Token', csrfToken)
        .send({
          title: 'Persistent Event',
          description: 'Verifies SQLite file durability across restarts.',
          category: 'Workshop',
          eventDate: offsetDate(14),
          startTime: '11:00',
          venue: 'Room 404',
          organizer: 'QA Team',
          capacity: 5,
          registrationDeadline: offsetDate(13),
          isPublished: true,
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.event.id;

      const regRes = await request(app)
        .post(`/api/events/${eventId}/register`)
        .send({
          fullName: 'Persist User',
          email: 'persist@example.edu',
          phone: '+15557778888',
          institution: 'Durable Institute',
        });
      expect(regRes.status).toBe(201);
      const regCode = regRes.body.registration.registrationCode;

      db.close();

      // Session 2: Reopen same SQLite file cleanly
      db = initializeDatabase(dbPath);
      await ensureAdminAccount(db, config);
      app = createApp({ db, config });

      const eventCheck = await request(app).get(`/api/events/${eventId}`);
      expect(eventCheck.status).toBe(200);
      expect(eventCheck.body.event.title).toBe('Persistent Event');
      expect(eventCheck.body.event.availableSeats).toBe(4);

      const lookupCheck = await request(app)
        .post('/api/registrations/lookup')
        .send({ registrationCode: regCode, email: 'persist@example.edu' });
      expect(lookupCheck.status).toBe(200);
      expect(lookupCheck.body.registration.fullName).toBe('Persist User');

      db.close();
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
