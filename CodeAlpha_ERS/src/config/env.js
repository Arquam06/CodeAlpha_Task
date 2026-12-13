const path = require('node:path');

const PLACEHOLDER_VALUES = new Set([
  'replace-with-a-long-random-session-secret',
  'replace-with-a-strong-admin-password',
  'changeme',
  'secret',
  'password',
  'admin123',
]);

/**
 * Validates required runtime configuration from environment variables.
 * Throws a descriptive setup error if admin credentials or session secret are missing.
 */
function loadConfig(env = process.env) {
  const missing = [];

  const adminUsername = typeof env.ADMIN_USERNAME === 'string' ? env.ADMIN_USERNAME.trim() : '';
  const adminPassword = typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD : '';
  const sessionSecret = typeof env.SESSION_SECRET === 'string' ? env.SESSION_SECRET.trim() : '';

  if (!adminUsername) missing.push('ADMIN_USERNAME');
  if (!adminPassword) missing.push('ADMIN_PASSWORD');
  if (!sessionSecret) missing.push('SESSION_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `[Setup Error] Missing required environment variable(s): ${missing.join(', ')}.\n` +
      'Copy .env.example to .env and configure ADMIN_USERNAME, ADMIN_PASSWORD, and SESSION_SECRET before starting the server.'
    );
  }

  if (PLACEHOLDER_VALUES.has(adminPassword.toLowerCase()) || adminPassword.length < 8) {
    throw new Error(
      '[Setup Error] ADMIN_PASSWORD must be at least 8 characters and cannot use a placeholder or weak default password.'
    );
  }

  if (PLACEHOLDER_VALUES.has(sessionSecret.toLowerCase()) || sessionSecret.length < 16) {
    throw new Error(
      '[Setup Error] SESSION_SECRET must be at least 16 characters and cannot use a placeholder value.'
    );
  }

  return {
    port: Number(env.PORT) || 3000,
    nodeEnv: env.NODE_ENV || 'development',
    isProduction: env.NODE_ENV === 'production',
    corsOrigin: env.CORS_ORIGIN || 'http://localhost:3000',
    dbPath: env.DB_PATH || path.join(process.cwd(), 'data', 'ers.db'),
    sessionSecret,
    adminUsername,
    adminPassword,
  };
}

module.exports = { loadConfig };
