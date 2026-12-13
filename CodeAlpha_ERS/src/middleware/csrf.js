const crypto = require('node:crypto');
const { AppError } = require('../utils/errors');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Ensures every session has a cryptographically random CSRF token.
 */
function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

/**
 * Synchronizer-token CSRF protection for state-changing admin routes.
 */
function verifyAdminCsrf(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const sessionToken = req.session?.csrfToken;
  const providedToken = req.get('x-csrf-token') || req.body?._csrf;

  if (
    typeof sessionToken !== 'string' ||
    typeof providedToken !== 'string' ||
    sessionToken.length !== providedToken.length
  ) {
    return next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }

  const expectedBuf = Buffer.from(sessionToken, 'utf8');
  const providedBuf = Buffer.from(providedToken, 'utf8');

  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }

  return next();
}

module.exports = { ensureCsrfToken, verifyAdminCsrf };
