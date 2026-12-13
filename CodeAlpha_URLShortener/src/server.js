import 'dotenv/config';
import { initDatabase } from './db/database.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || './data/shortener.db';
const BASE_URL = process.env.BASE_URL;

const db = initDatabase(DB_PATH);
const app = createApp(db, { baseUrl: BASE_URL });

const server = app.listen(PORT, () => {
  console.log(`SnipLink URL Shortener listening on http://localhost:${PORT}`);
  console.log(`SQLite database initialized at ${DB_PATH}`);
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing server and SQLite database...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
