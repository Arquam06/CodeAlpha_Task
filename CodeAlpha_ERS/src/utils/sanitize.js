/**
 * Strips HTML tags and control characters from plain-text inputs to mitigate stored XSS.
 * Frontend templates also escape all rendered text via textContent/DOM APIs.
 */
function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}

/**
 * Escapes a single CSV field against formula injection and RFC-4180 quoting rules.
 */
function escapeCsvField(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

module.exports = { sanitizeText, escapeCsvField };
