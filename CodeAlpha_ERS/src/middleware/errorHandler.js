const path = require('node:path');
const { AppError } = require('../utils/errors');

/**
 * Handles unmatched API routes (JSON 404) and unmatched browser page routes (styled 404 HTML).
 */
function createNotFoundHandler(publicDir) {
  return (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({
        error: 'API endpoint not found.',
        code: 'NOT_FOUND',
      });
    }

    if (req.accepts('html') && publicDir) {
      return res.status(404).sendFile(path.join(publicDir, '404.html'));
    }

    return res.status(404).json({
      error: 'Resource not found.',
      code: 'NOT_FOUND',
    });
  };
}

/**
 * Centralized Express error handler. Never leaks stack traces or raw DB internals.
 */
function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body.',
      code: 'INVALID_JSON',
    });
  }

  if (err instanceof AppError) {
    const body = {
      error: err.message,
      code: err.code,
    };
    if (err.details) {
      body.details = err.details;
    }
    return res.status(err.statusCode).json(body);
  }

  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({
      error: 'A conflicting active record already exists.',
      code: 'CONFLICT',
    });
  }

  console.error('[Unhandled Server Error]', err?.message || err);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please try again later.',
    code: 'INTERNAL_ERROR',
  });
}

module.exports = { createNotFoundHandler, errorHandler };
