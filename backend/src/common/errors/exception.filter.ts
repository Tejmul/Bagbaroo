import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { requestContext } from '../context/request-context.js';
import { AppError, type ErrorCode } from './app-error.js';
import { loggable } from './loggable.js';

const byStatus: Record<number, [ErrorCode, string]> = {
  400: ['VALIDATION_FAILED', 'That request was not valid.'],
  401: ['UNAUTHENTICATED', 'Please sign in to continue.'],
  403: ['FORBIDDEN', 'You cannot do that.'],
  404: ['NOT_FOUND', 'We could not find that.'],
  413: ['TOO_LARGE', 'That is too large.'],
  429: ['RATE_LIMITED', 'Too many attempts. Please wait a little and try again.'],
};

/** Every failure leaves as the same envelope. Nothing internal ever does. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    const { requestId } = requestContext.get();
    const { status, code, message, fields, retryAfter } = this.describe(error);
    if (status >= 500) this.logger.error({ requestId, err: loggable(error) });
    if (retryAfter) res.setHeader('Retry-After', String(retryAfter));
    res.status(status).json({ error: { code, message, ...(fields && { fields }), requestId } });
  }

  private describe(error: unknown): {
    status: number;
    code: ErrorCode;
    message: string;
    fields?: Record<string, string>;
    retryAfter?: number;
  } {
    if (error instanceof AppError) return error;
    // Two people saved the same thing at the same moment; the database kept the first.
    if ((error as { code?: unknown } | null)?.code === 'P2002')
      return { status: 409, code: 'CONFLICT_STATE', message: 'This has just changed. Please check it again.' };
    // body-parser and Nest errors carry a status; their own message is not shown.
    const status = error instanceof HttpException ? error.getStatus() : httpStatusOf(error);
    const known = status ? byStatus[status] : undefined;
    if (status && known) return { status, code: known[0], message: known[1] };
    return { status: 500, code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' };
  }
}

function httpStatusOf(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}
