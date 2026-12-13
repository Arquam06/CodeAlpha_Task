const { AppError } = require('../utils/errors');

/**
 * Protects admin API endpoints by requiring an active authenticated admin session.
 */
function requireAdminAuth(req, _res, next) {
  if (!req.session || !req.session.admin) {
    return next(new AppError('Authentication required. Please log in as admin.', 401, 'UNAUTHORIZED'));
  }
  return next();
}

module.exports = { requireAdminAuth };
