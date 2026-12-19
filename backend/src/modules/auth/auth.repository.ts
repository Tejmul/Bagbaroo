import { Injectable } from '@nestjs/common';
import { Db } from '../../common/db/db.service.js';

/**
 * Runs before anyone is signed in, so there is no actor to pass. Every method is keyed by
 * something only the right person holds: a verified phone, an email with a password, or a secret token.
 */
@Injectable()
export class AuthRepository {
  constructor(private readonly db: Db) {}

  async upsertUser(phone: string) {
    const existing = await this.db.client.profile.findUnique({ where: { phone } });
    if (existing) return { profile: existing, isNew: false };
    const profile = await this.db.client.profile.upsert({
      where: { phone },
      create: { phone, role: 'user' },
      update: {},
    });
    return { profile, isNew: true };
  }

  /** The traveller of the demo page. Made on first use. */
  demoUser(phone: string, displayName: string) {
    return this.db.client.profile.upsert({
      where: { phone },
      create: { phone, role: 'user', displayName },
      update: {},
    });
  }

  /** Whoever signs in with this email: a vendor or the admin. Travellers have no email. */
  byEmail(email: string, role?: 'vendor') {
    return this.db.client.profile.findFirst({
      where: { email, role: role ?? { in: ['vendor', 'admin'] } },
      include: { credential: true, vendor: { select: { status: true } } },
    });
  }
  byId(id: string) {
    return this.db.client.profile.findUnique({
      where: { id },
      include: { credential: true, vendor: { select: { status: true } } },
    });
  }

  // ── sessions ──────────────────────────────────────────────────────
  async createSession(data: {
    profileId: string;
    familyId: string;
    refreshTokenHash: string;
    userAgent: string;
    ip: string;
    expiresAt: Date;
  }) {
    await this.db.client.session.create({ data });
  }
  /** Spends a refresh token. Exactly one of two simultaneous calls can win. */
  async spendSession(refreshTokenHash: string) {
    const { count } = await this.db.client.session.updateMany({
      where: { refreshTokenHash, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }
  sessionByHash(refreshTokenHash: string) {
    return this.db.client.session.findUnique({ where: { refreshTokenHash } });
  }
  async revokeFamily(familyId: string) {
    await this.db.client.session.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  async revokeAll(profileId: string, exceptFamily?: string) {
    const where = { profileId, revokedAt: null, ...(exceptFamily && { familyId: { not: exceptFamily } }) };
    const live = await this.db.client.session.findMany({ where, select: { familyId: true }, distinct: ['familyId'] });
    await this.db.client.session.updateMany({ where, data: { revokedAt: new Date() } });
    return live.map((s) => s.familyId);
  }
  liveSessions(profileId: string) {
    return this.db.client.session.findMany({
      where: { profileId, revokedAt: null, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
  }
  async familyOf(profileId: string, sessionId: string) {
    return (await this.db.client.session.findFirst({ where: { id: sessionId, profileId }, select: { familyId: true } }))
      ?.familyId;
  }

  // ── vendor invitations and password resets ────────────────────────
  invitation(tokenHash: string) {
    return this.db.client.vendorInvitation.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    });
  }
  async useInvitation(id: string) {
    const { count } = await this.db.client.vendorInvitation.updateMany({
      where: { id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }
  async emailTaken(email: string) {
    return Boolean(await this.db.client.profile.findUnique({ where: { email }, select: { id: true } }));
  }
  async createVendor(v: {
    email: string;
    passwordHash: string;
    companyName: string;
    contactPerson: string;
    contactPhone: string;
    destinationIds: string[];
  }) {
    const destinations = await this.db.client.destination.findMany({
      where: { id: { in: v.destinationIds } },
      select: { id: true },
    });
    return this.db.client.profile.create({
      data: {
        role: 'vendor',
        email: v.email,
        displayName: v.contactPerson,
        credential: { create: { passwordHash: v.passwordHash } },
        vendor: {
          create: {
            companyName: v.companyName,
            contactPerson: v.contactPerson,
            contactPhone: v.contactPhone,
            status: 'active',
            destinations: { create: destinations.map((d) => ({ destinationId: d.id })) },
          },
        },
      },
      include: { vendor: { select: { status: true, id: true } } },
    });
  }
  async createReset(profileId: string, tokenHash: string, expiresAt: Date) {
    await this.db.client.passwordReset.create({ data: { profileId, tokenHash, expiresAt } });
  }
  reset(tokenHash: string) {
    return this.db.client.passwordReset.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      include: { profile: { select: { email: true } } },
    });
  }
  /** Using one link also spends any other open link for the same person. */
  async useReset(id: string, profileId: string) {
    const { count } = await this.db.client.passwordReset.updateMany({
      where: { id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count === 1)
      await this.db.client.passwordReset.updateMany({
        where: { profileId, usedAt: null },
        data: { usedAt: new Date() },
      });
    return count === 1;
  }

  // ── credentials ───────────────────────────────────────────────────
  async setPassword(profileId: string, passwordHash: string) {
    await this.db.client.credential.update({ where: { profileId }, data: { passwordHash } });
  }
  async setTotp(profileId: string, totpSecretEnc: string, recoveryCodeHashes: string[]) {
    await this.db.client.credential.update({ where: { profileId }, data: { totpSecretEnc, recoveryCodeHashes } });
  }
  /** Removes one recovery code. False if it was not there, so a code works exactly once. */
  async spendRecoveryCode(profileId: string, hash: string) {
    const changed = await this.db.client.$executeRaw`
      UPDATE credentials SET recovery_code_hashes = array_remove(recovery_code_hashes, ${hash}), updated_at = now()
      WHERE profile_id = ${profileId}::uuid AND ${hash} = ANY(recovery_code_hashes)`;
    return changed === 1;
  }

  async removeExpired(now: Date) {
    const old = { expiresAt: { lt: now } };
    await this.db.client.session.deleteMany({ where: old });
    await this.db.client.vendorInvitation.deleteMany({ where: { ...old, usedAt: null } });
    await this.db.client.passwordReset.deleteMany({ where: old });
  }
}
