import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Role } from '../../common/auth/actor.js';
import { TokenService } from '../../common/auth/token.service.js';
import { requestContext } from '../../common/context/request-context.js';
import { hashToken, randomToken } from '../../common/crypto/crypto.js';
import { Transactions } from '../../common/db/transactions.js';
import { unauthenticated } from '../../common/errors/app-error.js';
import { Realtime } from '../../common/realtime/realtime.js';
import { DAY, HOUR } from '../../common/time/time.js';
import { AuditService } from '../audit/audit.service.js';
import { Notifier } from '../notifications/notifier.js';
import type { SessionDto } from './auth.dto.js';
import { AuthRepository } from './auth.repository.js';

const REFRESH_LIFETIME: Record<Role, number> = { user: 30 * DAY, vendor: 7 * DAY, admin: 12 * HOUR };

export interface IssuedSession {
  session: SessionDto;
  refreshToken: string;
  expiresAt: Date;
}
export interface SessionOwner {
  id: string;
  role: Role;
  displayName: string;
  status: 'active' | 'blocked';
  vendor?: { status: 'invited' | 'pending' | 'active' | 'suspended' } | null;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    private readonly notifier: Notifier,
    private readonly realtime: Realtime,
    private readonly tx: Transactions,
  ) {}

  async start(owner: SessionOwner): Promise<IssuedSession> {
    const issued = await this.issue(owner, randomUUID(), new Date(Date.now() + REFRESH_LIFETIME[owner.role]));
    await this.audit.record({ profileId: owner.id, role: owner.role }, 'session.started', 'profile', owner.id);
    return issued;
  }

  private async issue(owner: SessionOwner, familyId: string, expiresAt: Date): Promise<IssuedSession> {
    if (owner.status !== 'active') throw unauthenticated('This account has been blocked. Please contact us.');
    const refreshToken = randomToken();
    const { ip, userAgent } = requestContext.get();
    await this.repo.createSession({
      profileId: owner.id,
      familyId,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt,
      ip,
      userAgent: userAgent.slice(0, 300),
    });
    return {
      refreshToken,
      expiresAt,
      session: {
        accessToken: await this.tokens.sign(owner.id, owner.role, familyId),
        profile: {
          id: owner.id,
          role: owner.role,
          displayName: owner.displayName,
          ...(owner.vendor && { vendorStatus: owner.vendor.status }),
        },
      },
    };
  }

  /** Swaps a refresh token for a new one. A token seen twice means someone has a copy: the whole family ends. */
  async refresh(refreshToken: string | undefined): Promise<IssuedSession> {
    if (!refreshToken) throw unauthenticated();
    const hash = hashToken(refreshToken);
    const session = await this.repo.sessionByHash(hash);
    if (!session) throw unauthenticated();
    if (!(await this.repo.spendSession(hash))) {
      if (session.usedAt && !session.revokedAt) await this.endStolenFamily(session.profileId, session.familyId);
      throw unauthenticated();
    }
    const owner = await this.repo.byId(session.profileId);
    if (!owner) throw unauthenticated();
    // The admin's 12 hours are counted from sign-in; others are extended by use.
    const expiresAt = owner.role === 'admin' ? session.expiresAt : new Date(Date.now() + REFRESH_LIFETIME[owner.role]);
    return this.issue(owner, session.familyId, expiresAt);
  }

  private async endStolenFamily(profileId: string, familyId: string) {
    await this.tx.run(async () => {
      await this.repo.revokeFamily(familyId);
      await this.audit.record('system', 'session.reuse_detected', 'profile', profileId);
      await this.notifier.security(
        'A sign-in was ended for safety',
        'An old session token was used twice, which can mean it was copied. The session has been closed.',
      );
    });
    await this.tokens.revokeSession(familyId);
    this.realtime.endSessions(profileId, familyId);
  }

  async end(refreshToken: string | undefined) {
    const session = refreshToken && (await this.repo.sessionByHash(hashToken(refreshToken)));
    if (session) await this.endFamily(session.profileId, session.familyId);
  }

  async endFamily(profileId: string, familyId: string) {
    await this.repo.revokeFamily(familyId);
    await this.tokens.revokeSession(familyId);
    this.realtime.endSessions(profileId, familyId);
  }

  /** Signs a person out everywhere, or everywhere except the session they are using. */
  async endAll(profileId: string, exceptFamily?: string) {
    for (const family of await this.repo.revokeAll(profileId, exceptFamily)) {
      await this.tokens.revokeSession(family);
      this.realtime.endSessions(profileId, family);
    }
  }
}
