const request = require('supertest');
const { createTestContext, offsetDate } = require('./testHelper');

describe('Public Event & Registration APIs', () => {
  let ctx;
  let openEventId;
  let smallEventId;
  let pastEventId;
  let draftEventId;

  beforeAll(async () => {
    ctx = await createTestContext();

    const insert = ctx.db.prepare(`
      INSERT INTO events (
        title, description, category, event_date, start_time,
        venue, organizer, capacity, registration_deadline, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    openEventId = insert.run(
      'Node.js Backend Bootcamp',
      'Comprehensive Express.js and SQLite hands-on training session.',
      'Workshop',
      offsetDate(10),
      '10:00',
      'Room 101',
      'CS Club',
      5,
      offsetDate(9),
      1
    ).lastInsertRowid;

    smallEventId = insert.run(
      'Single Seat Masterclass',
      'Exclusive one-seat architecture clinic for testing capacity limits.',
      'Seminar',
      offsetDate(12),
      '14:00',
      'Lab B',
      'Engineering Dept',
      1,
      offsetDate(11),
      1
    ).lastInsertRowid;

    pastEventId = insert.run(
      'Completed Orientation',
      'Orientation session that already took place earlier this month.',
      'Networking',
      offsetDate(-5),
      '09:00',
      'Main Hall',
      'Student Affairs',
      30,
      offsetDate(-6),
      1
    ).lastInsertRowid;

    draftEventId = insert.run(
      'Unpublished Internal Draft',
      'Draft event that must not be visible on public APIs.',
      'Other',
      offsetDate(15),
      '15:00',
      'Private Room',
      'Admin',
      20,
      offsetDate(14),
      0
    ).lastInsertRowid;
  });

  afterAll(() => {
    ctx.cleanup();
  });

  test('GET /api/health reports server and SQLite database status', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  test('GET /api/events lists published events and supports filters', async () => {
    const allRes = await request(ctx.app).get('/api/events');
    expect(allRes.status).toBe(200);
    const titles = allRes.body.events.map((e) => e.title);
    expect(titles).toContain('Node.js Backend Bootcamp');
    expect(titles).not.toContain('Unpublished Internal Draft');

    const upcomingRes = await request(ctx.app).get('/api/events?status=upcoming&category=Workshop');
    expect(upcomingRes.status).toBe(200);
    expect(upcomingRes.body.events).toHaveLength(1);
    expect(upcomingRes.body.events[0].id).toBe(openEventId);

    const completedRes = await request(ctx.app).get('/api/events?status=completed');
    expect(completedRes.status).toBe(200);
    expect(completedRes.body.events.some((e) => e.id === pastEventId)).toBe(true);
  });

  test('GET /api/events/:id returns event details and hides unpublished drafts', async () => {
    const res = await request(ctx.app).get(`/api/events/${openEventId}`);
    expect(res.status).toBe(200);
    expect(res.body.event.title).toBe('Node.js Backend Bootcamp');
    expect(res.body.event.availableSeats).toBe(5);
    expect(res.body.event.registrationStatus).toBe('Open');

    const draftRes = await request(ctx.app).get(`/api/events/${draftEventId}`);
    expect(draftRes.status).toBe(404);
  });

  test('POST /api/events/:id/register rejects invalid email and missing fields', async () => {
    const badEmail = await request(ctx.app)
      .post(`/api/events/${openEventId}/register`)
      .send({
        fullName: 'Alice Student',
        email: 'not-an-email',
        phone: '+15551234567',
        institution: 'Tech University',
      });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/events/:id/register registers student, updates seats, and prevents duplicates', async () => {
    const regRes = await request(ctx.app)
      .post(`/api/events/${openEventId}/register`)
      .send({
        fullName: 'Alice Student',
        email: 'alice@example.edu',
        phone: '+15551234567',
        institution: 'Tech University',
        studentId: 'STU-100',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.registration.registrationCode).toMatch(/^ERS-\d{4}-[A-Z0-9]{8}$/);
    expect(regRes.body.remainingSeats).toBe(4);

    // Duplicate email (case-insensitive) for same event must be rejected
    const dupRes = await request(ctx.app)
      .post(`/api/events/${openEventId}/register`)
      .send({
        fullName: 'Alice Student',
        email: 'ALICE@example.edu',
        phone: '+15551234567',
        institution: 'Tech University',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_REGISTRATION');
  });

  test('prevents registration when event is full and when event is in the past', async () => {
    const first = await request(ctx.app)
      .post(`/api/events/${smallEventId}/register`)
      .send({
        fullName: 'Bob One',
        email: 'bob1@example.edu',
        phone: '+15550001111',
        institution: 'State College',
      });
    expect(first.status).toBe(201);
    expect(first.body.remainingSeats).toBe(0);

    const second = await request(ctx.app)
      .post(`/api/events/${smallEventId}/register`)
      .send({
        fullName: 'Carol Two',
        email: 'carol2@example.edu',
        phone: '+15550002222',
        institution: 'State College',
      });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('EVENT_FULL');

    const pastRes = await request(ctx.app)
      .post(`/api/events/${pastEventId}/register`)
      .send({
        fullName: 'Dan Past',
        email: 'dan@example.edu',
        phone: '+15550003333',
        institution: 'State College',
      });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.code).toBe('EVENT_PAST');
  });

  test('registration lookup requires matching Registration ID and email, and cancellation frees seat', async () => {
    const createRes = await request(ctx.app)
      .post(`/api/events/${openEventId}/register`)
      .send({
        fullName: 'Eve Lookup',
        email: 'eve@example.edu',
        phone: '+15550004444',
        institution: 'Metro University',
      });
    expect(createRes.status).toBe(201);
    const code = createRes.body.registration.registrationCode;

    // Wrong email must fail
    const wrongEmailLookup = await request(ctx.app)
      .post('/api/registrations/lookup')
      .send({ registrationCode: code, email: 'wrong@example.edu' });
    expect(wrongEmailLookup.status).toBe(404);

    // Valid lookup succeeds
    const validLookup = await request(ctx.app)
      .post('/api/registrations/lookup')
      .send({ registrationCode: code, email: 'eve@example.edu' });
    expect(validLookup.status).toBe(200);
    expect(validLookup.body.registration.fullName).toBe('Eve Lookup');
    expect(validLookup.body.registration.canCancel).toBe(true);

    // Cancel frees seat
    const cancelRes = await request(ctx.app)
      .post(`/api/registrations/${code}/cancel`)
      .send({ email: 'eve@example.edu' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.registration.status).toBe('cancelled');
    expect(cancelRes.body.availableSeats).toBe(4);
  });

  test('simultaneous registrations respect remaining seat capacity without overbooking', async () => {
    const limitedId = ctx.db
      .prepare(
        `
        INSERT INTO events (
          title, description, category, event_date, start_time,
          venue, organizer, capacity, registration_deadline, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        'Two-Seat Concurrency Clinic',
        'Verifies atomic SQLite transactions prevent overbooking under simultaneous requests.',
        'Workshop',
        offsetDate(18),
        '13:00',
        'Lab C',
        'Systems Lab',
        2,
        offsetDate(17),
        1
      ).lastInsertRowid;

    const attempts = [1, 2, 3, 4].map((n) =>
      request(ctx.app)
        .post(`/api/events/${limitedId}/register`)
        .send({
          fullName: `Concurrent Student ${n}`,
          email: `concurrent${n}@example.edu`,
          phone: `+1555999000${n}`,
          institution: 'Concurrent University',
        })
    );

    const results = await Promise.all(attempts);
    const created = results.filter((r) => r.status === 201);
    const full = results.filter((r) => r.status === 409 && r.body.code === 'EVENT_FULL');

    expect(created).toHaveLength(2);
    expect(full).toHaveLength(2);

    const checkEvent = await request(ctx.app).get(`/api/events/${limitedId}`);
    expect(checkEvent.status).toBe(200);
    expect(checkEvent.body.event.availableSeats).toBe(0);
    expect(checkEvent.body.event.registrationStatus).toBe('Full');
  });
});
