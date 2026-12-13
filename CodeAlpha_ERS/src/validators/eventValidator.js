const { AppError } = require('../utils/errors');
const { sanitizeText } = require('../utils/sanitize');

const ALLOWED_CATEGORIES = new Set([
  'Workshop',
  'Seminar',
  'Conference',
  'Hackathon',
  'Networking',
  'Cultural',
  'Sports',
  'Other',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidCalendarDate(dateStr) {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Validates and sanitizes an admin event creation/update payload.
 */
function validateEventPayload(body = {}) {
  const title = sanitizeText(body.title);
  if (!title || title.length < 3 || title.length > 140) {
    throw new AppError('Event title must be between 3 and 140 characters.', 400, 'VALIDATION_ERROR');
  }

  const description = sanitizeText(body.description);
  if (!description || description.length < 10 || description.length > 2000) {
    throw new AppError(
      'Event description must be between 10 and 2000 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const category = sanitizeText(body.category);
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw new AppError(
      `Category must be one of: ${Array.from(ALLOWED_CATEGORIES).join(', ')}.`,
      400,
      'VALIDATION_ERROR'
    );
  }

  const eventDate = sanitizeText(body.event_date ?? body.eventDate);
  if (!isValidCalendarDate(eventDate)) {
    throw new AppError('Event date must be a valid date in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
  }

  const startTime = sanitizeText(body.start_time ?? body.startTime);
  if (!TIME_24H_RE.test(startTime)) {
    throw new AppError('Start time must be a valid 24-hour time in HH:MM format.', 400, 'VALIDATION_ERROR');
  }

  const venue = sanitizeText(body.venue);
  if (!venue || venue.length < 2 || venue.length > 160) {
    throw new AppError('Venue must be between 2 and 160 characters.', 400, 'VALIDATION_ERROR');
  }

  const organizer = sanitizeText(body.organizer);
  if (!organizer || organizer.length < 2 || organizer.length > 120) {
    throw new AppError('Organizer must be between 2 and 120 characters.', 400, 'VALIDATION_ERROR');
  }

  const rawCapacity = Number(body.capacity);
  if (!Number.isInteger(rawCapacity) || rawCapacity < 1 || rawCapacity > 100000) {
    throw new AppError('Capacity must be a positive integer between 1 and 100000.', 400, 'VALIDATION_ERROR');
  }

  const deadline = sanitizeText(body.registration_deadline ?? body.registrationDeadline ?? eventDate);
  if (!isValidCalendarDate(deadline)) {
    throw new AppError(
      'Registration deadline must be a valid date in YYYY-MM-DD format.',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (deadline > eventDate) {
    throw new AppError(
      'Registration deadline cannot be after the event date.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const isPublishedInput = body.is_published ?? body.isPublished;
  const isPublished = isPublishedInput === undefined ? 1 : isPublishedInput ? 1 : 0;

  return {
    title,
    description,
    category,
    event_date: eventDate,
    start_time: startTime,
    venue,
    organizer,
    capacity: rawCapacity,
    registration_deadline: deadline,
    is_published: isPublished,
  };
}

function parsePositiveId(rawId, label = 'ID') {
  const num = Number(rawId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
  return num;
}

module.exports = {
  ALLOWED_CATEGORIES,
  isValidCalendarDate,
  validateEventPayload,
  parsePositiveId,
};
