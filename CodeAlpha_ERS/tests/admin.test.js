const request = require('supertest');
const { createTestContext, offsetDate } = require('./testHelper');

describe('Admin Authentication, CSRF, Event CRUD, Registrations & CSV Export', () => {
  let ctx;

  beforeAll(async () => {
    ctx = await createTestContext({ login: { max: 5, windowMs: 60_000 } });
  });

  afterAll(() => {
    ctx.cleanup();
  });

  test('protected admin routes reject unauthenticated requests with 401', async () => {
    const res = await request(ctx.app).get('/api/admin/dashboard');
    expect(res.status).toBe(401);
  });

  test('invalid admin login fails with 401 and valid login sets session + CSRF token', async () => {
    const badLogin = await request(ctx.app)
      .post('/api/admin/login')
      .send({ username: 'testadmin', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(ctx.app);
    const loginRes = await agent
      .post('/api/admin/login')
      .send({ username: 'testadmin', password: 'StrongTestPassword123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.admin.username).toBe('testadmin');
    expect(loginRes.body.csrfToken).toBeTruthy();

    const meRes = await agent.get('/api/admin/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.authenticated).toBe(true);
  });

  test('admin state-changing requests reject missing CSRF token with 403', async () => {
    const agent = request.agent(ctx.app);
    await agent
      .post('/api/admin/login')
      .send({ username: 'testadmin', password: 'StrongTestPassword123!' });

    const res = await agent
      .post('/api/admin/events')
      .send({
        title: 'Unverified Request Event',
        description: 'Should be blocked because X-CSRF-Token header is omitted.',
        category: 'Workshop',
        eventDate: offsetDate(10),
        startTime: '11:00',
        venue: 'Hall A',
        organizer: 'Org',
        capacity: 25,
        registrationDeadline: offsetDate(9),
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF_INVALID');
  });

  test('admin can create, edit, protect capacity, list, cancel registrations, export CSV, and delete events', async () => {
    const agent = request.agent(ctx.app);
    const loginRes = await agent
      .post('/api/admin/login')
      .send({ username: 'testadmin', password: 'StrongTestPassword123!' });
    const { csrfToken } = loginRes.body;

    // Create event
    const createRes = await agent
      .post('/api/admin/events')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Security Engineering Summit',
        description: 'Deep dive into web security, rate limiting, and session hardening.',
        category: 'Conference',
        eventDate: offsetDate(20),
        startTime: '09:00',
        venue: 'Auditorium 1',
        organizer: 'InfoSec Society',
        capacity: 2,
        registrationDeadline: offsetDate(18),
        isPublished: true,
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event.id;

    // Register 2 students via public API
    const r1 = await request(ctx.app)
      .post(`/api/events/${eventId}/register`)
      .send({
        fullName: 'Student One',
        email: 'one@college.edu',
        phone: '+15551110001',
        institution: 'Alpha College',
      });
    expect(r1.status).toBe(201);

    const r2 = await request(ctx.app)
      .post(`/api/events/${eventId}/register`)
      .send({
        fullName: '=Student Two',
        email: 'two@college.edu',
        phone: '+15551110002',
        institution: 'Beta College',
      });
    expect(r2.status).toBe(201);

    // Attempt to reduce capacity below active registrations (2 -> 1) must fail
    const badUpdate = await agent
      .put(`/api/admin/events/${eventId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Security Engineering Summit',
        description: 'Deep dive into web security, rate limiting, and session hardening.',
        category: 'Conference',
        eventDate: offsetDate(20),
        startTime: '09:00',
        venue: 'Auditorium 1',
        organizer: 'InfoSec Society',
        capacity: 1,
        registrationDeadline: offsetDate(18),
        isPublished: true,
      });
    expect(badUpdate.status).toBe(400);
    expect(badUpdate.body.code).toBe('CAPACITY_BELOW_REGISTRATIONS');

    // Valid edit increases capacity
    const goodUpdate = await agent
      .put(`/api/admin/events/${eventId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Security Engineering Summit v2',
        description: 'Updated description for web security and session hardening.',
        category: 'Conference',
        eventDate: offsetDate(20),
        startTime: '09:30',
        venue: 'Auditorium 2',
        organizer: 'InfoSec Society',
        capacity: 10,
        registrationDeadline: offsetDate(18),
        isPublished: true,
      });
    expect(goodUpdate.status).toBe(200);
    expect(goodUpdate.body.event.title).toBe('Security Engineering Summit v2');

    // Dashboard stats match real DB values
    const dashRes = await agent.get('/api/admin/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.stats.totalEvents).toBe(1);
    expect(dashRes.body.stats.totalRegistrations).toBe(2);
    expect(dashRes.body.stats.availableSeats).toBe(8);

    // Admin lists registrations and cancels one
    const regsRes = await agent.get('/api/admin/registrations?search=Student');
    expect(regsRes.status).toBe(200);
    expect(regsRes.body.registrations).toHaveLength(2);

    const cancelRes = await agent
      .patch(`/api/admin/registrations/${r1.body.registration.id}/cancel`)
      .set('X-CSRF-Token', csrfToken);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.registration.status).toBe('cancelled');

    // Export CSV (verifying formula-injection neutralization on '=Student Two')
    const csvRes = await agent.get('/api/admin/registrations/export');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('"Registration ID","Full Name"');
    expect(csvRes.text).toContain('"\'=Student Two"');

    // Delete event safely cascades registrations
    const delRes = await agent
      .delete(`/api/admin/events/${eventId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(delRes.status).toBe(200);
    expect(delRes.body.removedRegistrations).toBe(2);

    // Logout clears session
    const logoutRes = await agent
      .post('/api/admin/logout')
      .set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get('/api/admin/dashboard');
    expect(afterLogout.status).toBe(401);
  });

  test('login rate limiter blocks excessive failed attempts', async () => {
    const rateCtx = await createTestContext({ login: { max: 2, windowMs: 60_000 } });
    try {
      await request(rateCtx.app).post('/api/admin/login').send({ username: 'x', password: 'y' });
      await request(rateCtx.app).post('/api/admin/login').send({ username: 'x', password: 'y' });
      const third = await request(rateCtx.app)
        .post('/api/admin/login')
        .send({ username: 'x', password: 'y' });
      expect(third.status).toBe(429);
      expect(third.body.code).toBe('RATE_LIMITED');
    } finally {
      rateCtx.cleanup();
    }
  });
});
