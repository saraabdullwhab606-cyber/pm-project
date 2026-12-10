export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Maps PostgreSQL errors to honest HTTP answers. The unique-application
// constraint is the interesting one: the database, not the UI, refuses it.
export function toHttpError(err) {
  if (err instanceof HttpError) return err;
  const code = err?.code;
  if (code === '23505') {
    if (err.constraint === 'interests_one_per_opportunity') {
      return new HttpError(409, 'You have already applied to this opportunity.', 'duplicate_application');
    }
    if (err.constraint === 'users_email_key') {
      return new HttpError(409, 'An account with that email already exists.', 'duplicate_email');
    }
    if (err.constraint === 'verification_one_pending') {
      return new HttpError(409, 'A verification request is already waiting for review.', 'duplicate_request');
    }
    return new HttpError(409, 'That record already exists.', 'conflict');
  }
  if (code === '42501') return new HttpError(403, 'Your role cannot perform this action.', 'forbidden');
  if (code === '23514') return new HttpError(400, 'That value is not allowed.', 'check_violation');
  if (code === '23503') return new HttpError(400, 'A related record is missing.', 'foreign_key');
  if (code === 'P0002') return new HttpError(404, 'Not found.', 'not_found');
  return null;
}
