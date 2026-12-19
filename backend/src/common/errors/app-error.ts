export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT_STATE'
  | 'DATE_UNAVAILABLE'
  | 'QUOTATION_EXPIRED'
  | 'STALE_VERSION'
  | 'VENDOR_DETAILS_FOUND'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'INTERNAL';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const invalid = (fields: Record<string, string>, message = 'Please check the highlighted fields.') =>
  new AppError(400, 'VALIDATION_FAILED', message, fields);
export const unauthenticated = (message = 'Please sign in to continue.') =>
  new AppError(401, 'UNAUTHENTICATED', message);
export const forbidden = (message = 'You cannot do that.') => new AppError(403, 'FORBIDDEN', message);
/** Used both for "does not exist" and "is not yours", so nothing is revealed. */
export const notFound = () => new AppError(404, 'NOT_FOUND', 'We could not find that.');
export const conflict = (message: string, code: ErrorCode = 'CONFLICT_STATE', fields?: Record<string, string>) =>
  new AppError(409, code, message, fields);
export const rateLimited = (retryAfter: number, message = 'Too many attempts. Please wait a little and try again.') =>
  new AppError(429, 'RATE_LIMITED', message, undefined, retryAfter);

/** Turns a scoped lookup that returned nothing into a 404. */
export function found<T>(row: T | null | undefined): T {
  if (row === null || row === undefined) throw notFound();
  return row;
}
