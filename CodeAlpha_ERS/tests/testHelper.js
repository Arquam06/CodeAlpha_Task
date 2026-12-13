const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { initializeDatabase } = require('../src/database/db');
const { ensureAdminAccount } = require('../src/database/seed');
const { createApp } = require('../src/app');

function offsetDate(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function createTestContext(rateLimitOptions = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ers-jest-'));
  const dbPath = path.join(tempDir, 'test-ers.db');

  const config = {
    port: 0,
    nodeEnv: 'test',
    isProduction: false,
    corsOrigin: 'http://localhost:3000',
    dbPath,
    sessionSecret: 'test-session-secret-at-least-32-chars',
    adminUsername: 'testadmin',
    adminPassword: 'StrongTestPassword123!',
  };

  const db = initializeDatabase(dbPath);
  await ensureAdminAccount(db, config);

  const app = createApp({
    db,
    config,
    rateLimitOptions: {
      login: rateLimitOptions.login || { max: 100 },
      registration: rateLimitOptions.registration || { max: 200 },
    },
  });

  function cleanup() {
    if (db.open) {
      db.close();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  return { db, app, dbPath, config, cleanup };
}

module.exports = { createTestContext, offsetDate };
