import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { catchError, from, mergeMap, throwError } from 'rxjs';
import type { Actor } from '../../common/auth/actor.js';
import { AppError } from '../../common/errors/app-error.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { Notifier } from './notifier.js';

const WINDOW = 600;
const BURST = 20;

/** Someone trying one id after another gets only 404s. The admin hears about it (SECURITY.md 12). */
@Injectable()
export class ProbeWatch implements NestInterceptor {
  constructor(
    private readonly limiter: RateLimiter,
    private readonly notifier: Notifier,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      catchError((error: unknown) => {
        const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor }>();
        const probing =
          error instanceof AppError &&
          error.status === 404 &&
          req.actor &&
          req.actor.role !== 'admin' &&
          Object.keys(req.params ?? {}).length > 0;
        if (!probing) return throwError(() => error);
        return from(this.count(req.actor!)).pipe(mergeMap(() => throwError(() => error)));
      }),
    );
  }

  private async count({ profileId, role }: Actor) {
    const n = await this.limiter.count(`probe:${profileId}`, WINDOW).catch(() => 0);
    if (n === BURST)
      await this.notifier
        .security(
          'Someone may be guessing addresses',
          `A ${role} account asked for ${BURST} things that are not theirs within 10 minutes. Account: ${profileId}`,
        )
        .catch(() => undefined);
  }
}
