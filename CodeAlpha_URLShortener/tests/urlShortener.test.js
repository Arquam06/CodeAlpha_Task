import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { initDatabase } from '../src/db/database.js';
import { createApp } from '../src/app.js';

describe('SnipLink URL Shortener API & SQLite Persistence', () => {
  let tempDir;
  let dbPath;
  let db;
  let app;

  before(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniplink-test-'));
    dbPath = path.join(tempDir, 'test-shortener.db');
    db = initDatabase(dbPath);
    app = createApp(db, { baseUrl: 'http://localhost:3000' });
  });

  after(() => {
    if (db?.open) {
      db.close();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('GET /api/health returns database connectivity status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('POST /api/urls creates a short link and reuses duplicates without custom alias', async () => {
    const createRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.reused, false);
    assert.equal(createRes.body.isCustom, false);
    assert.ok(createRes.body.shortCode.length >= 3);
    assert.equal(createRes.body.shortUrl, `http://localhost:3000/${createRes.body.shortCode}`);

    const duplicateRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' });

    assert.equal(duplicateRes.status, 200);
    assert.equal(duplicateRes.body.reused, true);
    assert.equal(duplicateRes.body.shortCode, createRes.body.shortCode);
  });

  it('POST /api/urls supports custom aliases and rejects duplicate aliases with 409', async () => {
    const customRes = await request(app)
      .post('/api/urls')
      .send({
        originalUrl: 'https://nodejs.org/en',
        customAlias: 'node-home',
      });

    assert.equal(customRes.status, 201);
    assert.equal(customRes.body.shortCode, 'node-home');
    assert.equal(customRes.body.isCustom, true);
    assert.equal(customRes.body.shortUrl, 'http://localhost:3000/node-home');

    const conflictRes = await request(app)
      .post('/api/urls')
      .send({
        originalUrl: 'https://expressjs.com/',
        customAlias: 'node-home',
      });

    assert.equal(conflictRes.status, 409);
    assert.match(conflictRes.body.error, /already taken/i);
  });

  it('validates malformed URLs, unsafe protocols, and invalid or reserved aliases', async () => {
    const emptyRes = await request(app).post('/api/urls').send({ originalUrl: '' });
    assert.equal(emptyRes.status, 400);

    const invalidUrlRes = await request(app).post('/api/urls').send({ originalUrl: 'not-a-valid-url' });
    assert.equal(invalidUrlRes.status, 400);

    const jsProtoRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'javascript:alert(1)' });
    assert.equal(jsProtoRes.status, 400);

    const shortAliasRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'https://example.com', customAlias: 'ab' });
    assert.equal(shortAliasRes.status, 400);

    const reservedAliasRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'https://example.com', customAlias: 'api' });
    assert.equal(reservedAliasRes.status, 400);
  });

  it('GET /:code redirects with 302 and increments click analytics', async () => {
    const redirectRes = await request(app).get('/node-home');
    assert.equal(redirectRes.status, 302);
    assert.equal(redirectRes.headers.location, 'https://nodejs.org/en');

    const secondRedirect = await request(app).get('/node-home');
    assert.equal(secondRedirect.status, 302);

    const statsRes = await request(app).get('/api/urls/node-home');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.clicks, 2);
    assert.ok(statsRes.body.lastAccessedAt);
  });

  it('GET /api/urls returns URL history and aggregate analytics summary', async () => {
    const listRes = await request(app).get('/api/urls');
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.urls));
    assert.equal(listRes.body.summary.totalLinks, 2);
    assert.equal(listRes.body.summary.totalClicks, 2);
    assert.equal(listRes.body.summary.customLinks, 1);
  });

  it('returns 404 for unknown short codes on both API and redirect endpoints', async () => {
    const api404 = await request(app).get('/api/urls/missing123');
    assert.equal(api404.status, 404);

    const redirect404 = await request(app).get('/missing123').set('Accept', 'application/json');
    assert.equal(redirect404.status, 404);
  });

  it('DELETE /api/urls/:code removes the short link', async () => {
    const createRes = await request(app)
      .post('/api/urls')
      .send({ originalUrl: 'https://sqlite.org/', customAlias: 'sqlite-docs' });
    assert.equal(createRes.status, 201);

    const deleteRes = await request(app).delete('/api/urls/sqlite-docs');
    assert.equal(deleteRes.status, 200);

    const afterDelete = await request(app).get('/api/urls/sqlite-docs');
    assert.equal(afterDelete.status, 404);
  });

  it('persists shortened URLs and click counts across database/server restart', async () => {
    db.close();

    const reopenedDb = initDatabase(dbPath);
    const restartedApp = createApp(reopenedDb, { baseUrl: 'http://localhost:3000' });
    db = reopenedDb;

    const statsRes = await request(restartedApp).get('/api/urls/node-home');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.originalUrl, 'https://nodejs.org/en');
    assert.equal(statsRes.body.clicks, 2);

    const redirectRes = await request(restartedApp).get('/node-home');
    assert.equal(redirectRes.status, 302);
    assert.equal(redirectRes.headers.location, 'https://nodejs.org/en');

    const updatedStats = await request(restartedApp).get('/api/urls/node-home');
    assert.equal(updatedStats.status, 200);
    assert.equal(updatedStats.body.clicks, 3);
  });
});
