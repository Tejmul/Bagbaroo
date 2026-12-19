import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ENV, type Env } from '../../config/env.js';
import { forbidden, unauthenticated } from '../errors/app-error.js';
import { RedisService } from '../redis/redis.service.js';
import { AccessRepository } from './access.repository.js';
import type { Actor, Role } from './actor.js';

const ISSUER = 'travel-api';
const AUDIENCE = 'travel-web';
const LIFETIME: Record<Role, number> = { user: 15 * 60, vendor: 15 * 60, admin: 10 * 60 };
const REVOKED_TTL = 16 * 60; // a little longer than the longest access token

interface Claims {
  sub: string;
  role: Role;
  sid: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly access: AccessRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  sign(profileId: string, role: Role, sessionFamily: string): Promise<string> {
    return this.jwt.signAsync(
      { role, sid: sessionFamily },
      {
        secret: this.env.JWT_SECRET,
        algorithm: 'HS256',
        issuer: ISSUER,
        audience: AUDIENCE,
        subject: profileId,
        expiresIn: LIFETIME[role],
      },
    );
  }

  /** Verifies a token and turns it into an Actor. Used by the HTTP guard and by the socket handshake. */
  async authenticate(token: string | undefined, options: { allowInactiveVendor?: boolean } = {}): Promise<Actor> {
    if (!token) throw unauthenticated();
    let claims: Claims;
    try {
      claims = await this.jwt.verifyAsync<Claims>(token, {
        secret: this.env.JWT_SECRET,
        algorithms: ['HS256'],
        issuer: ISSUER,
        audience: AUDIENCE,
      });
    } catch {
      throw unauthenticated();
    }
    const revoked = await this.redis.client.exists(`revoked:profile:${claims.sub}`, `revoked:session:${claims.sid}`);
    if (revoked) throw unauthenticated();

    const base = { profileId: claims.sub, sessionId: claims.sid };
    if (claims.role !== 'vendor') return { ...base, role: claims.role };
    const vendor = await this.access.vendorOf(claims.sub);
    if (!vendor) throw unauthenticated();
    if (vendor.status !== 'active' && !options.allowInactiveVendor) throw forbidden('Your account is not active yet.');
    return { ...base, role: 'vendor', vendorId: vendor.id };
  }

  /** When a token that has already been verified runs out, in milliseconds. */
  expiresAt(token: string): number {
    return this.jwt.decode<{ exp: number }>(token).exp * 1000;
  }

  /** Makes a block or sign-out immediate instead of waiting for the access token to expire. */
  async revokeProfile(profileId: string) {
    await this.redis.client.set(`revoked:profile:${profileId}`, '1', 'EX', REVOKED_TTL);
  }
  async restoreProfile(profileId: string) {
    await this.redis.client.del(`revoked:profile:${profileId}`);
  }
  async revokeSession(sessionFamily: string) {
    await this.redis.client.set(`revoked:session:${sessionFamily}`, '1', 'EX', REVOKED_TTL);
  }
}
