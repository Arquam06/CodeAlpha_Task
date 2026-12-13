const { AppError } = require('../utils/errors');
const { sanitizeText } = require('../utils/sanitize');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;
const REG_CODE_RE = /^[A-Z0-9-]{6,32}$/;

/**
 * Validates and sanitizes a student event registration submission.
 */
function validateRegistrationPayload(body = {}) {
  const fullName = sanitizeText(body.full_name ?? body.fullName);
  if (!fullName || fullName.length < 2 || fullName.length > 100) {
    throw new AppError('Full name must be between 2 and 100 characters.', 400, 'VALIDATION_ERROR');
  }

  const email = sanitizeText(body.email).toLowerCase();
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }

  const phone = sanitizeText(body.phone);
  const digitsOnly = phone.replace(/\D/g, '');
  if (!phone || !PHONE_RE.test(phone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
    throw new AppError('Please provide a valid phone number (7 to 15 digits).', 400, 'VALIDATION_ERROR');
  }

  const institution = sanitizeText(body.institution);
  if (!institution || institution.length < 2 || institution.length > 140) {
    throw new AppError('College/institution must be between 2 and 140 characters.', 400, 'VALIDATION_ERROR');
  }

  const rawStudentId = body.student_id ?? body.studentId;
  let studentId = null;
  if (rawStudentId !== undefined && rawStudentId !== null) {
    const cleaned = sanitizeText(String(rawStudentId));
    if (cleaned.length > 40) {
      throw new AppError('Student ID must not exceed 40 characters.', 400, 'VALIDATION_ERROR');
    }
    studentId = cleaned || null;
  }

  return {
    full_name: fullName,
    email,
    phone,
    institution,
    student_id: studentId,
  };
}

/**
 * Validates registration lookup / cancellation verification inputs.
 */
function validateLookupPayload(body = {}, codeOverride = null) {
  const rawCode = codeOverride ?? body.registration_code ?? body.registrationCode ?? body.code;
  const registrationCode = sanitizeText(rawCode).toUpperCase();
  if (!registrationCode || !REG_CODE_RE.test(registrationCode)) {
    throw new AppError('Please enter a valid Registration ID.', 400, 'VALIDATION_ERROR');
  }

  const email = sanitizeText(body.email).toLowerCase();
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    throw new AppError('Please enter the registered email address.', 400, 'VALIDATION_ERROR');
  }

  return {
    registration_code: registrationCode,
    email,
  };
}

module.exports = {
  validateRegistrationPayload,
  validateLookupPayload,
};
