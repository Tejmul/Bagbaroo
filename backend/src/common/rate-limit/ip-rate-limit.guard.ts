import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { RateLimiter } from './rate-limiter.js';

@Injectable()
export class IpRateLimitGuard implements CanActivate {
  constructor(private readonly limiter: RateLimiter) {}

  async canActivate(ctx: ExecutionContext) {
    if (ctx.getType() !== 'http') return true;
    await this.limiter.hit(`ip:${ctx.switchToHttp().getRequest<Request>().ip}`, { max: 300, seconds: 60 });
    return true;
  }
}
