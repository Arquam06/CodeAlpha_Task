const path = require('node:path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const cors = require('cors');

const { EventService } = require('./services/eventService');
const { RegistrationService } = require('./services/registrationService');
const { AdminService } = require('./services/adminService');
const { createPublicController } = require('./controllers/publicController');
const { createAdminController } = require('./controllers/adminController');
const { createPublicRoutes } = require('./routes/publicRoutes');
const { createAdminRoutes } = require('./routes/adminRoutes');
const {
  createLoginRateLimiter,
  createRegistrationRateLimiter,
} = require('./middleware/rateLimiters');
const { createNotFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp({ db, config, rateLimitOptions = {} }) {
  const app = express();
  const publicDir = path.resolve(__dirname, '..', 'public');

  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '64kb' }));

  app.use(
    session({
      name: 'ers.sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProduction,
        maxAge: 8 * 60 * 60 * 1000,
      },
    })
  );

  app.use(express.static(publicDir));

  const eventService = new EventService(db);
  const registrationService = new RegistrationService(db);
  const adminService = new AdminService(db);

  const publicController = createPublicController({
    db,
    eventService,
    registrationService,
  });
  const adminController = createAdminController({
    adminService,
    eventService,
    registrationService,
  });

  const loginLimiter = createLoginRateLimiter(rateLimitOptions.login);
  const registrationLimiter = createRegistrationRateLimiter(rateLimitOptions.registration);

  app.use('/api', createPublicRoutes(publicController, { registrationLimiter }));
  app.use('/api/admin', createAdminRoutes(adminController, { loginLimiter }));

  app.use(createNotFoundHandler(publicDir));
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
