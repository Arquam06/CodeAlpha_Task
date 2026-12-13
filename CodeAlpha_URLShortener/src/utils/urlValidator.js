const RESERVED_ALIASES = new Set([
  'api',
  'health',
  'urls',
  'public',
  'assets',
  'favicon.ico',
  'index.html',
  'styles.css',
  'app.js',
]);

const ALIAS_PATTERN = /^[a-zA-Z0-9_-]{3,32}$/;

/**
 * Creates a structured HTTP validation error.
 * @param {string} message
 * @param {number} statusCode
 */
export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

/**
 * Validates and normalizes an incoming HTTP(S) URL.
 * @param {unknown} rawUrl
 * @returns {string} Normalized URL string.
 */
export function validateAndNormalizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    throw new AppError('Please provide a valid URL string.', 400);
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AppError('URL is required.', 400);
  }

  if (trimmed.length > 2048) {
    throw new AppError('URL must not exceed 2048 characters.', 400);
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError('Invalid URL format. Include http:// or https://.', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only http:// and https:// URLs are supported.', 400);
  }

  if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
    throw new AppError('URL must contain a valid domain name.', 400);
  }

  return parsed.toString();
}

/**
 * Validates an optional custom alias.
 * @param {unknown} rawAlias
 * @returns {string | null} Trimmed alias or null if not supplied.
 */
export function validateCustomAlias(rawAlias) {
  if (rawAlias === undefined || rawAlias === null) {
    return null;
  }

  if (typeof rawAlias !== 'string') {
    throw new AppError('Custom alias must be a string.', 400);
  }

  const trimmed = rawAlias.trim();
  if (!trimmed) {
    return null;
  }

  if (!ALIAS_PATTERN.test(trimmed)) {
    throw new AppError(
      'Custom alias must be 3 to 32 characters and contain only letters, numbers, hyphens, or underscores.',
      400
    );
  }

  if (RESERVED_ALIASES.has(trimmed.toLowerCase())) {
    throw new AppError(`The alias "${trimmed}" is reserved and cannot be used.`, 400);
  }

  return trimmed;
}

/**
 * Validates a short code path parameter.
 * @param {string} code
 * @returns {string}
 */
export function validateShortCodeParam(code) {
  if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{3,32}$/.test(code)) {
    throw new AppError('Invalid short code format.', 400);
  }
  return code;
}
