const rateLimit = require('express-rate-limit');

function createLoginRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000,
    max: options.max || 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many login attempts. Please wait 15 minutes before trying again.',
      code: 'RATE_LIMITED',
    },
  });
}

function createRegistrationRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000,
    max: options.max || 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests from this IP. Please slow down and try again shortly.',
      code: 'RATE_LIMITED',
    },
  });
}

module.exports = {
  createLoginRateLimiter,
  createRegistrationRateLimiter,
};
