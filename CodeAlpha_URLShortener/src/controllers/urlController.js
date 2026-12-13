import { nanoid } from 'nanoid';
import {
  AppError,
  validateAndNormalizeUrl,
  validateCustomAlias,
  validateShortCodeParam,
} from '../utils/urlValidator.js';

const RESERVED_SHORT_CODES = new Set([
  'api',
  'health',
  'urls',
  'public',
  'assets',
  'favicon',
]);

/**
 * Resolves the public base URL for building full short links.
 * @param {import('express').Request} req
 * @param {string | undefined} configuredBaseUrl
 * @returns {string}
 */
function resolveBaseUrl(req, configuredBaseUrl) {
  if (configuredBaseUrl) {
    return configuredBaseUrl.replace(/\/+$/, '');
  }
  const host = req.get('host');
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/**
 * Formats a SQLite url row into the public API response shape.
 * @param {object} row
 * @param {string} baseUrl
 */
function formatUrlRecord(row, baseUrl) {
  return {
    id: row.id,
    shortCode: row.short_code,
    shortUrl: `${baseUrl}/${row.short_code}`,
    originalUrl: row.original_url,
    isCustom: Boolean(row.is_custom),
    clicks: row.clicks,
    lastAccessedAt: row.last_accessed_at,
    createdAt: row.created_at,
  };
}

/**
 * Generates a unique, non-reserved short code using nanoid.
 * @param {import('../models/urlModel.js').UrlModel} urlModel
 * @returns {string}
 */
function generateUniqueCode(urlModel) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = nanoid(7);
    if (!RESERVED_SHORT_CODES.has(candidate.toLowerCase()) && !urlModel.findByCode(candidate)) {
      return candidate;
    }
  }
  throw new AppError('Unable to generate a unique short code. Please try again.', 500);
}

/**
 * Factory creating Express route handlers bound to a UrlModel instance.
 * @param {import('../models/urlModel.js').UrlModel} urlModel
 * @param {{ baseUrl?: string }} [options]
 */
export function createUrlController(urlModel, options = {}) {
  const configuredBaseUrl = options.baseUrl;

  return {
    healthCheck(_req, res) {
      const dbOk = urlModel.healthCheck();
      res.status(200).json({
        status: 'ok',
        database: dbOk ? 'connected' : 'unavailable',
        timestamp: new Date().toISOString(),
      });
    },

    shortenUrl(req, res) {
      const rawUrl = req.body?.originalUrl ?? req.body?.url;
      const normalizedUrl = validateAndNormalizeUrl(rawUrl);
      const customAlias = validateCustomAlias(req.body?.customAlias);
      const baseUrl = resolveBaseUrl(req, configuredBaseUrl);

      if (customAlias) {
        const existingAlias = urlModel.findByCode(customAlias);
        if (existingAlias) {
          throw new AppError(`Custom alias "${customAlias}" is already taken.`, 409);
        }

        const created = urlModel.create({
          shortCode: customAlias,
          originalUrl: normalizedUrl,
          isCustom: true,
        });

        return res.status(201).json({
          ...formatUrlRecord(created, baseUrl),
          reused: false,
        });
      }

      const existing = urlModel.findReusableByOriginalUrl(normalizedUrl);
      if (existing) {
        return res.status(200).json({
          ...formatUrlRecord(existing, baseUrl),
          reused: true,
        });
      }

      const shortCode = generateUniqueCode(urlModel);
      const created = urlModel.create({
        shortCode,
        originalUrl: normalizedUrl,
        isCustom: false,
      });

      return res.status(201).json({
        ...formatUrlRecord(created, baseUrl),
        reused: false,
      });
    },

    listUrls(req, res) {
      const baseUrl = resolveBaseUrl(req, configuredBaseUrl);
      const { items, summary } = urlModel.listAll();

      res.status(200).json({
        urls: items.map((row) => formatUrlRecord(row, baseUrl)),
        summary: {
          totalLinks: summary.total_links,
          totalClicks: summary.total_clicks,
          customLinks: summary.custom_links,
        },
      });
    },

    getUrlStats(req, res) {
      const code = validateShortCodeParam(req.params.code);
      const record = urlModel.findByCode(code);
      if (!record) {
        throw new AppError(`Short URL "${code}" was not found.`, 404);
      }

      const baseUrl = resolveBaseUrl(req, configuredBaseUrl);
      res.status(200).json(formatUrlRecord(record, baseUrl));
    },

    deleteUrl(req, res) {
      const code = validateShortCodeParam(req.params.code);
      const deleted = urlModel.deleteByCode(code);
      if (!deleted) {
        throw new AppError(`Short URL "${code}" was not found.`, 404);
      }

      res.status(200).json({
        message: 'Short URL deleted successfully.',
        shortCode: code,
      });
    },

    redirectToOriginalUrl(req, res, next) {
      const code = req.params.code;
      if (!/^[a-zA-Z0-9_-]{3,32}$/.test(code)) {
        return next();
      }

      const record = urlModel.findByCode(code);
      if (!record) {
        return next();
      }

      urlModel.incrementClicks(code);
      return res.redirect(302, record.original_url);
    },
  };
}
