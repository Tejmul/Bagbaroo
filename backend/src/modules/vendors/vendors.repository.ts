import { Injectable } from '@nestjs/common';
import type { AdminActor, VendorActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { ApplicationStatus, Prisma, VendorStatus } from '../../generated/prisma/client.js';
import type { VendorsQuery } from './vendors.dto.js';

const details = {
  profile: { select: { email: true } },
  destinations: { include: { destination: { select: { id: true, name: true } } } },
} satisfies Prisma.VendorInclude;
const withRecord = { ...details, invitations: { select: { status: true } } } satisfies Prisma.VendorInclude;

@Injectable()
export class VendorsRepository {
  constructor(private readonly db: Db) {}

  findSelf(actor: VendorActor) {
    return this.db.client.vendor.findFirst({
      where: { id: actor.vendorId, profileId: actor.profileId },
      include: details,
    });
  }
  updateSelf(actor: VendorActor, data: { companyName: string; contactPerson: string; contactPhone: string }) {
    return this.db.client.vendor.update({
      where: { id: actor.vendorId, profileId: actor.profileId },
      data: { ...data, profile: { update: { displayName: data.contactPerson } } },
      include: details,
    });
  }

  async createApplication(data: Prisma.PartnerApplicationCreateInput) {
    return (await this.db.client.partnerApplication.create({ data, select: { id: true } })).id;
  }

  adminList(_actor: AdminActor, q: VendorsQuery) {
    return this.db.client.vendor.findMany({
      where: { status: q.status },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: withRecord,
      ...pageArgs(q),
    });
  }
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.vendor.findUnique({ where: { id }, include: withRecord });
  }
  async adminSetStatus(_actor: AdminActor, id: string, from: VendorStatus[], to: VendorStatus) {
    const { count } = await this.db.client.vendor.updateMany({
      where: { id, status: { in: from } },
      data: { status: to },
    });
    return count === 1;
  }
  async adminSetDestinations(_actor: AdminActor, vendorId: string, destinationIds: string[]) {
    const known = await this.db.client.destination.findMany({
      where: { id: { in: destinationIds } },
      select: { id: true },
    });
    await this.db.client.vendorDestination.deleteMany({ where: { vendorId } });
    await this.db.client.vendorDestination.createMany({ data: known.map((d) => ({ vendorId, destinationId: d.id })) });
  }

  async emailTaken(_actor: AdminActor, email: string) {
    return Boolean(await this.db.client.profile.findUnique({ where: { email }, select: { id: true } }));
  }
  adminInvitations(_actor: AdminActor) {
    return this.db.client.vendorInvitation.findMany({
      where: { usedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  adminInvitation(_actor: AdminActor, id: string) {
    return this.db.client.vendorInvitation.findFirst({ where: { id, usedAt: null } });
  }
  /** A new invitation replaces any open one for the same address. */
  async adminCreateInvitation(
    _actor: AdminActor,
    data: { email: string; destinationIds: string[]; tokenHash: string; expiresAt: Date },
  ) {
    await this.db.client.vendorInvitation.deleteMany({ where: { email: data.email, usedAt: null } });
    return this.db.client.vendorInvitation.create({ data });
  }
  async adminDeleteInvitation(_actor: AdminActor, id: string) {
    return (await this.db.client.vendorInvitation.deleteMany({ where: { id, usedAt: null } })).count === 1;
  }

  adminApplications(_actor: AdminActor, status?: ApplicationStatus) {
    return this.db.client.partnerApplication.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, take: 200 });
  }
  adminApplication(_actor: AdminActor, id: string) {
    return this.db.client.partnerApplication.findUnique({ where: { id } });
  }
  async adminSettleApplication(_actor: AdminActor, id: string, status: 'approved' | 'rejected') {
    return (
      (await this.db.client.partnerApplication.updateMany({ where: { id, status: 'new' }, data: { status } })).count ===
      1
    );
  }
}

export type VendorRow = NonNullable<Awaited<ReturnType<VendorsRepository['findSelf']>>>;
export type AdminVendorRow = NonNullable<Awaited<ReturnType<VendorsRepository['adminFind']>>>;
