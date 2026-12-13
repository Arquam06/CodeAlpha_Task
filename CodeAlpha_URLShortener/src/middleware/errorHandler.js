import { AppError } from '../utils/urlValidator.js';

/**
 * Handles unmatched API routes and unknown short links.
 */
export function notFoundHandler(req, res) {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      error: 'API endpoint not found.',
    });
  }

  if (req.accepts('html')) {
    return res.status(404).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Link Not Found | SnipLink</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: radial-gradient(circle at 15% 15%, #E9E7FF 0%, transparent 45%),
                  radial-gradient(circle at 85% 80%, #DCEBFA 0%, transparent 45%),
                  #F8FAFC;
      color: #202B45;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: rgba(255, 255, 255, 0.92);
      backdrop-filter: blur(14px);
      border: 1px solid #E2E7F0;
      border-radius: 20px;
      padding: 36px 32px;
      text-align: center;
      box-shadow: 0 18px 40px rgba(32, 43, 69, 0.08);
    }
    .icon-box {
      width: 54px;
      height: 54px;
      margin: 0 auto 16px;
      border-radius: 16px;
      background: #FEF0EE;
      border: 1px solid #F4CDBB;
      color: #B42318;
      display: grid;
      place-items: center;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: #E9E7FF;
      color: #4647A8;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    h1 { margin: 0 0 8px; font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
    p { margin: 0 0 24px; color: #4E5B78; line-height: 1.55; font-size: 14.5px; }
    a {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 11px 20px;
      border-radius: 10px;
      background: linear-gradient(135deg, #7778D8 0%, #6061C4 100%);
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
      box-shadow: 0 6px 16px rgba(119, 120, 216, 0.28);
      transition: transform 160ms ease, box-shadow 160ms ease;
    }
    a:hover { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(119, 120, 216, 0.36); }
    @media (prefers-reduced-motion: reduce) {
      a { transition: none; }
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="icon-box" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        <line x1="2" x2="22" y1="2" y2="22" />
      </svg>
    </div>
    <span class="badge">404 &middot; Link Not Found</span>
    <h1>Short link not found</h1>
    <p>This short URL does not exist or may have been removed by its owner.</p>
    <a href="/">Return to SnipLink Dashboard</a>
  </main>
</body>
</html>`);
  }

  return res.status(404).json({ error: 'Short URL not found.' });
}

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body.',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
    });
  }

  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({
      error: 'Short alias already exists. Please choose another alias.',
    });
  }

  console.error('[Server Error]', err);
  return res.status(500).json({
    error: 'An unexpected server error occurred.',
  });
}
