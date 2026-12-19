import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { generateSecret, generateURI, verify } from 'otplib';
import type { AdminActor, VendorActor } from '../../common/auth/actor.js';
import { requestContext } from '../../common/context/request-context.js';
import { decrypt, encrypt, hashToken, randomCode, randomToken } from '../../common/crypto/crypto.js';
import { assertStrongPassword, hashPassword, verifyPassword } from '../../common/crypto/passwords.js';
import { Transactions } from '../../common/db/transactions.js';
import { found, invalid, notFound, unauthenticated } from '../../common/errors/app-error.js';
import { Lockout } from '../../common/rate-limit/lockout.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { RedisService } from '../../common/redis/redis.service.js';
import { HOUR } from '../../common/time/time.js';
import { ENV, type Env } from '../../config/env.js';
import { BotCheck } from '../../integrations/bot-check/bot-check.js';
import { EmailProvider } from '../../integrations/email/email.provider.js';
import { OtpProvider } from '../../integrations/otp/otp.provider.js';
import { AuditService } from '../audit/audit.service.js';
import { Notifier } from '../notifications/notifier.js';
import type {
  AcceptInvitationDto,
  LoginCodeDto,
  PasswordLoginDto,
  ResetPasswordDto,
  SendOtpDto,
  VerifyOtpDto,
} from './auth.dto.js';
import { AuthRepository } from './auth.repository.js';
import { SessionService, type IssuedSession } from './session.service.js';

/** Who the demo page signs in as. The vendor is the first one the seed makes. */
export const DEMO = { phone: '+919812300001', name: 'Priya Nair', vendorEmail: 'vendor1@travel.local' };
const BAD_LOGIN = 'That email and password do not match.';
const BAD_LINK = 'This link has expired or was already used. Ask for a new one.';

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly sessions: SessionService,
    private readonly limiter: RateLimiter,
    private readonly lockout: Lockout,
    private readonly redis: RedisService,
    private readonly botCheck: BotCheck,
    private readonly otp: OtpProvider,
    private readonly email: EmailProvider,
    private readonly audit: AuditService,
    private readonly notifier: Notifier,
    private readonly tx: Transactions,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async assertHuman(token: string) {
    if (!(await this.botCheck.verify(token, requestContext.get().ip)))
      throw invalid({ botToken: 'Please complete the check and try again.' });
  }

  // ── users: phone and one-time code ────────────────────────────────

  async sendOtp({ phone, botToken }: SendOtpDto) {
    await this.assertHuman(botToken);
    await this.limiter.hit(`otp:ip:${requestContext.get().ip}`, { max: 10, seconds: 3600 });
    await this.limiter.hit(`otp:phone:${phone}`, { max: 3, seconds: 900 });
    await this.limiter.hit(`otp:day:${phone}`, { max: 10, seconds: 86_400 });
    const sends = await this.limiter.count('otp:all', 3600);
    if (sends === 200)
      await this.notifier.security(
        'Unusual number of sign-in codes',
        'More than 200 sign-in codes were requested in the last hour. Someone may be abusing the sign-in form.',
      );
    await this.otp.send(phone);
  }

  async verifyOtp({ phone, code }: VerifyOtpDto): Promise<IssuedSession & { isNew: boolean }> {
    const subject = `otp:${phone}`;
    await this.lockout.attempt(subject);
    if (!(await this.otp.check(phone, code))) {
      await this.failed(subject, 'otp');
      throw invalid({ code: 'That code is not correct.' });
    }
    await this.lockout.succeeded(subject);
    const { profile, isNew } = await this.repo.upsertUser(phone);
    return { ...(await this.sessions.start(profile)), isNew };
  }

  // ── vendors and the admin: email and password ─────────────────────

  /**
   * One door for everyone who signs in by email, so no page or address says where the admin signs in.
   * A vendor is in after the password. The admin is not: the password earns only a short-lived challenge,
   * and the session starts after the code from the authenticator app (loginCode).
   */
  async emailLogin({
    email,
    password,
  }: PasswordLoginDto): Promise<{ issued: IssuedSession } | { challengeId: string }> {
    await this.limiter.hit(`login:ip:${requestContext.get().ip}`, { max: 20, seconds: 3600 });
    const subject = `login:${email}`;
    await this.lockout.attempt(subject);
    const profile = await this.repo.byEmail(email);
    if (!(await verifyPassword(profile?.credential?.passwordHash, password)) || !profile) {
      await this.failed(subject, profile?.role ?? 'email', profile?.id);
      throw unauthenticated(BAD_LOGIN);
    }
    await this.lockout.succeeded(subject);
    if (profile.role !== 'admin') return { issued: await this.sessions.start(profile) };
    const challengeId = randomUUID();
    await this.redis.client.set(`challenge:${challengeId}`, profile.id, 'EX', 300);
    return { challengeId };
  }

  private async failed(subject: string, kind: string, profileId?: string) {
    const locked = await this.lockout.failed(subject);
    await this.audit.record('anonymous', locked ? 'signin.locked' : 'signin.failed', 'profile', profileId ?? null, {
      after: { kind },
    });
    if (locked && kind !== 'otp')
      await this.notifier.security(
        'Repeated failed sign-ins',
        `A ${kind} account was locked after too many wrong attempts.`,
      );
  }

  async invitationEmail(token: string) {
    const invitation = await this.repo.invitation(hashToken(token));
    if (!invitation) throw invalid({ token: BAD_LINK }, BAD_LINK);
    return { email: invitation.email };
  }

  async acceptInvitation(body: AcceptInvitationDto): Promise<IssuedSession> {
    const invitation = await this.repo.invitation(hashToken(body.token));
    if (!invitation) throw invalid({ token: BAD_LINK }, BAD_LINK);
    assertStrongPassword(body.password, invitation.email);
    const passwordHash = await hashPassword(body.password);
    const profile = await this.tx.run(async () => {
      if (!(await this.repo.useInvitation(invitation.id)) || (await this.repo.emailTaken(invitation.email)))
        throw invalid({ token: BAD_LINK }, BAD_LINK);
      const created = await this.repo.createVendor({
        ...body,
        passwordHash,
        email: invitation.email,
        destinationIds: invitation.destinationIds,
      });
      await this.audit.record({ profileId: created.id, role: 'vendor' }, 'vendor.joined', 'vendor', created.vendor!.id);
      return created;
    });
    return this.sessions.start(profile);
  }

  async forgotPassword(email: string, botToken: string) {
    await this.assertHuman(botToken);
    await this.limiter.hit(`forgot:ip:${requestContext.get().ip}`, { max: 10, seconds: 3600 });
    await this.limiter.hit(`forgot:${email}`, { max: 3, seconds: 3600 });
    const profile = await this.repo.byEmail(email, 'vendor');
    if (!profile) return;
    const token = randomToken();
    await this.repo.createReset(profile.id, hashToken(token), new Date(Date.now() + HOUR / 2));
    // Not awaited: the answer must not take longer when the account exists.
    void this.email
      .send({
        to: email,
        subject: 'Set a new password',
        lines: [
          'Use this link within 30 minutes to set a new password.',
          'If you did not ask for this, you can ignore this email.',
        ],
        button: {
          label: 'Set a new password',
          url: `${this.env.FRONTEND_ORIGINS[0]}/vendor/reset-password#token=${token}`,
        },
      })
      .catch(() => undefined);
  }

  async resetPassword({ token, password }: ResetPasswordDto) {
    const reset = await this.repo.reset(hashToken(token));
    if (!reset) throw invalid({ token: BAD_LINK }, BAD_LINK);
    assertStrongPassword(password, reset.profile.email ?? undefined);
    const passwordHash = await hashPassword(password);
    await this.tx.run(async () => {
      if (!(await this.repo.useReset(reset.id, reset.profileId))) throw invalid({ token: BAD_LINK }, BAD_LINK);
      await this.repo.setPassword(reset.profileId, passwordHash);
      await this.audit.record('anonymous', 'password.reset', 'profile', reset.profileId);
    });
    await this.sessions.endAll(reset.profileId);
  }

  async changePassword(actor: VendorActor | AdminActor, currentPassword: string, newPassword: string) {
    const profile = found(await this.repo.byId(actor.profileId));
    const subject = `change:${actor.profileId}`;
    await this.lockout.attempt(subject);
    if (!(await verifyPassword(profile.credential?.passwordHash, currentPassword))) {
      await this.lockout.failed(subject);
      throw invalid({ currentPassword: 'That is not your current password.' });
    }
    await this.lockout.succeeded(subject);
    assertStrongPassword(newPassword, profile.email ?? undefined);
    await this.repo.setPassword(actor.profileId, await hashPassword(newPassword));
    await this.audit.record(actor, 'password.changed', 'profile', actor.profileId);
    await this.sessions.endAll(actor.profileId, actor.sessionId);
  }

  // ── the demo page ─────────────────────────────────────────────────

  /**
   * Opens a session as the demo traveller, the first sample vendor or the admin, with no code and no password.
   * It is for looking around on a developer's computer: it answers 404 unless DEMO_LOGIN is on,
   * and the app refuses to start with DEMO_LOGIN on in production or with real sign-in codes (config/env.ts).
   */
  async demoLogin(as: 'user' | 'vendor' | 'admin'): Promise<IssuedSession> {
    if (!this.env.DEMO_LOGIN) throw notFound();
    // Its own, roomier count: switching between the three people is the whole point of a demo.
    await this.limiter.hit(`demo:ip:${requestContext.get().ip}`, { max: 300, seconds: 3600 });
    const profile =
      as === 'user'
        ? await this.repo.demoUser(DEMO.phone, DEMO.name)
        : await this.repo.byEmail(as === 'vendor' ? DEMO.vendorEmail : this.env.ADMIN_EMAIL.toLowerCase());
    // The sample vendor exists after `pnpm seed`; without it there is nobody to be.
    if (profile?.role !== as) throw notFound();
    await this.audit.record('anonymous', 'signin.demo', 'profile', profile.id, { after: { kind: as } });
    return this.sessions.start(profile);
  }

  // ── the admin: the authenticator code after the password ──────────

  async loginCode({ challengeId, code }: LoginCodeDto): Promise<IssuedSession> {
    const profileId = await this.redis.client.get(`challenge:${challengeId}`);
    const expired = () => unauthenticated('Please enter your email and password again.');
    if (!profileId) throw expired();
    const subject = `totp:${profileId}`;
    await this.lockout.attempt(subject);
    const profile = await this.repo.byId(profileId);
    if (profile?.role !== 'admin') throw expired();
    if (!(await this.checkSecondFactor(profileId, profile.credential?.totpSecretEnc, code))) {
      await this.failed(subject, 'admin', profileId);
      throw invalid({ code: 'That code is not correct.' });
    }
    await this.lockout.succeeded(subject);
    if (!(await this.redis.client.del(`challenge:${challengeId}`))) throw expired();
    const issued = await this.sessions.start(profile);
    const { ip } = requestContext.get();
    void this.email
      .send({
        to: profile.email!,
        subject: 'New admin sign-in',
        lines: [
          `Someone signed in to the admin panel from ${ip || 'an unknown address'}.`,
          'If this was not you, change your password now and end the other sessions in Settings.',
        ],
      })
      .catch(() => undefined);
    return issued;
  }

  /** An authenticator code is accepted once only; a recovery code is removed when used. */
  private async checkSecondFactor(
    profileId: string,
    secretEnc: string | null | undefined,
    code: string,
  ): Promise<boolean> {
    const compact = code.replace(/[\s-]/g, '').toUpperCase();
    if (!/^\d{6}$/.test(compact)) return this.repo.spendRecoveryCode(profileId, hashToken(compact));
    if (!secretEnc) return false;
    const { valid } = await verify({
      secret: decrypt(secretEnc, this.env.TOTP_ENCRYPTION_KEY),
      token: compact,
      epochTolerance: 30,
    });
    if (!valid) return false;
    return (await this.redis.client.set(`totp:used:${profileId}:${compact}`, '1', 'EX', 120, 'NX')) === 'OK';
  }

  private async confirmAdmin(actor: AdminActor, currentPassword: string, totpCode: string) {
    const profile = found(await this.repo.byId(actor.profileId));
    const subject = `confirm:${actor.profileId}`;
    await this.lockout.attempt(subject);
    if (!(await verifyPassword(profile.credential?.passwordHash, currentPassword))) {
      await this.lockout.failed(subject);
      throw invalid({ currentPassword: 'That is not your current password.' });
    }
    if (!(await this.checkSecondFactor(actor.profileId, profile.credential?.totpSecretEnc, totpCode))) {
      await this.lockout.failed(subject);
      throw invalid({ totpCode: 'That code is not correct.' });
    }
    await this.lockout.succeeded(subject);
    return profile;
  }

  async adminChangePassword(actor: AdminActor, currentPassword: string, totpCode: string, newPassword: string) {
    await this.confirmAdmin(actor, currentPassword, totpCode);
    await this.changePassword(actor, currentPassword, newPassword);
  }

  async adminResetTotp(actor: AdminActor, currentPassword: string, totpCode: string) {
    const profile = await this.confirmAdmin(actor, currentPassword, totpCode);
    const fresh = newTotp(profile.email!, this.env);
    await this.repo.setTotp(actor.profileId, fresh.secretEnc, fresh.recoveryHashes);
    await this.audit.record(actor, 'totp.reset', 'profile', actor.profileId);
    await this.sessions.endAll(actor.profileId, actor.sessionId);
    return { uri: fresh.uri, secret: fresh.secret, recoveryCodes: fresh.recoveryCodes };
  }

  removeExpired = (now: Date) => this.repo.removeExpired(now);

  async adminSessions(actor: AdminActor) {
    return (await this.repo.liveSessions(actor.profileId)).map((s) => ({
      id: s.id,
      ip: s.ip,
      userAgent: s.userAgent,
      lastUsedAt: s.createdAt,
      current: s.familyId === actor.sessionId,
    }));
  }
  async endAdminSession(actor: AdminActor, id: string) {
    const family = found(await this.repo.familyOf(actor.profileId, id));
    await this.sessions.endFamily(actor.profileId, family);
    await this.audit.record(actor, 'session.ended', 'profile', actor.profileId);
  }
}

/** A new authenticator secret and ten single-use recovery codes. Shown once; only protected forms are stored. */
export function newTotp(email: string, env: Pick<Env, 'TOTP_ENCRYPTION_KEY' | 'BUSINESS_NAME'>) {
  const secret = generateSecret();
  const recoveryCodes = Array.from({ length: 10 }, () => `${randomCode(5)}-${randomCode(5)}`);
  return {
    secret,
    recoveryCodes,
    uri: generateURI({ issuer: `${env.BUSINESS_NAME} admin`, label: email, secret }),
    secretEnc: encrypt(secret, env.TOTP_ENCRYPTION_KEY),
    recoveryHashes: recoveryCodes.map((c) => hashToken(c.replace('-', ''))),
  };
}
