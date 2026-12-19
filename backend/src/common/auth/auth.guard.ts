import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { forbidden } from '../errors/app-error.js';
import { RateLimiter } from '../rate-limit/rate-limiter.js';
import type { Actor, Role } from './actor.js';
import { ALLOW_INACTIVE_VENDOR, IS_PUBLIC, ROLES } from './decorators.js';
import { TokenService } from './token.service.js';

/** Deny by default: a route with neither @Public() nor @Roles() is closed to everyone. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly limiter: RateLimiter,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true; // the socket authenticates its own handshake
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor }>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const actor = await this.tokens.authenticate(scheme === 'Bearer' ? token : undefined, {
      allowInactiveVendor: this.reflector.getAllAndOverride<boolean>(ALLOW_INACTIVE_VENDOR, targets),
    });
    if (!roles?.includes(actor.role)) throw forbidden();
    await this.limiter.hit(`profile:${actor.profileId}`, { max: 120, seconds: 60 });
    req.actor = actor;
    return true;
  }
}
