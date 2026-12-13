import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { UrlModel } from './models/urlModel.js';
import { createUrlController } from './controllers/urlController.js';
import { createApiRouter } from './routes/urlRoutes.js';
import { createRedirectRouter } from './routes/redirectRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');

/**
 * Builds and configures an Express application instance.
 * @param {import('better-sqlite3').Database} db
 * @param {{ baseUrl?: string }} [options]
 */
export function createApp(db, options = {}) {
  const app = express();
  const urlModel = new UrlModel(db);
  const controller = createUrlController(urlModel, options);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));
  app.use(express.static(publicDir));

  app.use('/api', createApiRouter(controller));
  app.use('/', createRedirectRouter(controller));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
