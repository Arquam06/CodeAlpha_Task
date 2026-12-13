const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const { loadConfig } = require('./config/env');
const { initializeDatabase } = require('./database/db');
const { ensureAdminAccount, seedInitialEventsIfEmpty } = require('./database/seed');
const { createApp } = require('./app');

async function startServer() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const db = initializeDatabase(config.dbPath);
  await ensureAdminAccount(db, config);
  const seededCount = seedInitialEventsIfEmpty(db);

  const app = createApp({ db, config });

  const server = app.listen(config.port, () => {
    console.log(`EventFlow ERS listening on http://localhost:${config.port}`);
    console.log(`SQLite database ready at ${config.dbPath}`);
    if (seededCount > 0) {
      console.log(`Seeded ${seededCount} initial sample events.`);
    }
  });

  function shutdown(signal) {
    console.log(`\nReceived ${signal}. Closing HTTP server and SQLite database...`);
    server.close(() => {
      db.close();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Fatal Startup Error]', err);
  process.exit(1);
});
