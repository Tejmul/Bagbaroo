import { Injectable } from '@nestjs/common';
import type { Actor, AdminActor, UserActor, VendorActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { toDbDate } from '../../common/time/time.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { Prisma, TripRequestStatus } from '../../generated/prisma/client.js';
import type { AdminRequestsQuery } from './trip-requests.dto.js';

const common = {
  destination: true,
  package: { include: { destination: true } },
  travellers: { orderBy: { position: 'asc' } },
} satisfies Prisma.TripRequestInclude;
const userView = {
  ...common,
  booking: { select: { id: true, reference: true, status: true, paymentStatus: true } },
  dateChanges: { where: { resolvedAt: null }, orderBy: { createdAt: 'desc' }, take: 1 },
  finalQuotations: { where: { status: { notIn: ['draft', 'superseded'] } }, orderBy: { version: 'desc' }, take: 1 },
} satisfies Prisma.TripRequestInclude;
const adminView = {
  ...common,
  booking: userView.booking,
  dateChanges: userView.dateChanges,
  user: true,
  finalQuotations: { orderBy: { version: 'desc' }, include: { source: { select: { total: true } } } },
  vendors: { include: { vendor: { select: { companyName: true } } }, orderBy: { createdAt: 'asc' } },
  vendorQuotations: { where: { status: 'submitted' }, orderBy: { version: 'desc' } },
} satisfies Prisma.TripRequestInclude;

/** What the caller may reach, as part of the query itself (SECURITY.md 2.3). */
function scope(actor: Actor | 'system'): Prisma.TripRequestWhereInput {
  if (actor === 'system' || actor.role === 'admin') return {};
  if (actor.role === 'user') return { userId: actor.profileId, deletedAt: null };
  return { vendors: { some: { vendorId: actor.vendorId } } };
}

@Injectable()
export class TripRequestsRepository {
  constructor(private readonly db: Db) {}

  // ── user ──────────────────────────────────────────────────────────
  listForUser(actor: UserActor) {
    return this.db.client.tripRequest.findMany({
      where: scope(actor),
      include: userView,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  findForUser(actor: UserActor, id: string) {
    return this.db.client.tripRequest.findFirst({ where: { id, ...scope(actor) }, include: userView });
  }
  countOpen(actor: UserActor) {
    return this.db.client.tripRequest.count({
      where: { ...scope(actor), status: { notIn: ['accepted', 'declined', 'cancelled', 'expired'] } },
    });
  }
  createDraft(actor: UserActor, data: { reference: string; destinationId?: string; packageId?: string }) {
    return this.db.client.tripRequest.create({ data: { ...data, userId: actor.profileId }, include: userView });
  }
  async updateDraft(actor: UserActor, id: string, data: Prisma.TripRequestUncheckedUpdateManyInput) {
    const { count } = await this.db.client.tripRequest.updateMany({
      where: { id, ...scope(actor), status: 'draft' },
      data,
    });
    return count === 1;
  }
  async replaceTravellers(
    actor: UserActor,
    requestId: string,
    travellers: Omit<Prisma.TravellerCreateManyInput, 'requestId'>[],
  ) {
    await this.db.client.traveller.deleteMany({ where: { requestId, request: { ...scope(actor), status: 'draft' } } });
    await this.db.client.traveller.createMany({ data: travellers.map((t) => ({ ...t, requestId })) });
  }

  // ── vendor ────────────────────────────────────────────────────────
  private vendorView(actor: VendorActor) {
    return {
      ...common,
      vendors: { where: { vendorId: actor.vendorId } },
      vendorQuotations: { where: { vendorId: actor.vendorId }, orderBy: { version: 'desc' }, take: 1 },
      finalQuotations: { where: { status: 'draft' }, select: { id: true } },
      booking: { select: { id: true, vendorId: true } },
    } satisfies Prisma.TripRequestInclude;
  }
  listForVendor(actor: VendorActor) {
    return this.db.client.tripRequest.findMany({
      where: scope(actor),
      include: this.vendorView(actor),
      orderBy: { submittedAt: 'desc' },
      take: 300,
    });
  }
  findForVendor(actor: VendorActor, id: string) {
    return this.db.client.tripRequest.findFirst({ where: { id, ...scope(actor) }, include: this.vendorView(actor) });
  }

  // ── admin ─────────────────────────────────────────────────────────
  adminList(_actor: AdminActor, q: AdminRequestsQuery) {
    const text = q.q?.trim();
    const like = { contains: text, mode: 'insensitive' as const };
    return this.db.client.tripRequest.findMany({
      where: {
        submittedAt: { not: null },
        status: q.status,
        destinationId: q.destinationId,
        ...(text && {
          OR: [
            { reference: like },
            { user: { displayName: like } },
            { user: { phone: { contains: text } } },
            { travellers: { some: { OR: [{ fullName: like }, { phone: { contains: text } }] } } },
          ],
        }),
      },
      include: adminView,
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      ...pageArgs(q),
    });
  }
  /** Drafts belong to the user alone until they are sent. */
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.tripRequest.findFirst({ where: { id, submittedAt: { not: null } }, include: adminView });
  }
  adminByStatus(_actor: AdminActor, statuses: TripRequestStatus[]) {
    return this.db.client.tripRequest.findMany({
      where: { submittedAt: { not: null }, status: { in: statuses } },
      include: adminView,
      orderBy: { updatedAt: 'asc' },
      take: 300,
    });
  }

  // ── every status change ───────────────────────────────────────────
  /** Checks ownership and current status, and changes it, in one statement (SECURITY.md 2.7). */
  async transition(
    actor: Actor | 'system',
    id: string,
    from: TripRequestStatus[],
    to: TripRequestStatus,
    data: Prisma.TripRequestUncheckedUpdateManyInput = {},
  ) {
    const { count } = await this.db.client.tripRequest.updateMany({
      where: { id, ...scope(actor), status: { in: from } },
      data: { ...data, status: to },
    });
    return count === 1;
  }

  async adminAskNewDate(_actor: AdminActor, requestId: string, adminNote: string, proposedDates: string[]) {
    await this.db.client.dateChangeRequest.updateMany({
      where: { requestId, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    await this.db.client.dateChangeRequest.create({
      data: { requestId, adminNote, proposedDates: proposedDates.map(toDbDate) },
    });
  }
  async resolveDateChange(actor: UserActor, requestId: string) {
    await this.db.client.dateChangeRequest.updateMany({
      where: { requestId, resolvedAt: null, request: scope(actor) },
      data: { resolvedAt: new Date() },
    });
  }

  // ── vendor invitations ────────────────────────────────────────────
  async vendorsForDestination(destinationId: string) {
    return (
      await this.db.client.vendor.findMany({
        where: { status: 'active', destinations: { some: { destinationId } } },
        select: { id: true },
      })
    ).map((v) => v.id);
  }
  async activeVendors(_actor: AdminActor, ids: string[]) {
    return (
      await this.db.client.vendor.findMany({ where: { id: { in: ids }, status: 'active' }, select: { id: true } })
    ).map((v) => v.id);
  }
  async invitedVendors(requestId: string, statuses?: Prisma.EnumInvitationStatusFilter) {
    return (
      await this.db.client.requestVendor.findMany({
        where: { requestId, status: statuses },
        select: { vendorId: true },
      })
    ).map((v) => v.vendorId);
  }
  async invite(requestId: string, vendorIds: string[], respondBy: Date) {
    await this.db.client.requestVendor.createMany({
      data: vendorIds.map((vendorId) => ({ requestId, vendorId, respondBy })),
      skipDuplicates: true,
    });
  }
  async markViewed(actor: VendorActor, requestId: string) {
    await this.db.client.requestVendor.updateMany({
      where: { requestId, vendorId: actor.vendorId, status: 'invited' },
      data: { status: 'viewed' },
    });
  }
  async vendorResponded(actor: VendorActor, requestId: string, status: 'quoted' | 'declined', declineReason?: string) {
    const from =
      status === 'declined'
        ? (['invited', 'viewed', 'declined'] as const)
        : (['invited', 'viewed', 'declined', 'quoted'] as const);
    const { count } = await this.db.client.requestVendor.updateMany({
      where: { requestId, vendorId: actor.vendorId, status: { in: [...from] } },
      data: { status, declineReason },
    });
    return count === 1;
  }
  async settleVendors(requestId: string, selected: string | null) {
    if (selected)
      await this.db.client.requestVendor.updateMany({
        where: { requestId, vendorId: selected },
        data: { status: 'selected' },
      });
    await this.db.client.requestVendor.updateMany({
      where: {
        requestId,
        ...(selected && { vendorId: { not: selected } }),
        status: { in: ['invited', 'viewed', 'quoted'] },
      },
      data: { status: 'not_selected' },
    });
  }
  async adminWithdraw(_actor: AdminActor, requestId: string, vendorId: string) {
    const { count } = await this.db.client.requestVendor.deleteMany({
      where: { requestId, vendorId, status: { in: ['invited', 'viewed', 'declined'] } },
    });
    return count === 1;
  }
  async adminSetDeadline(_actor: AdminActor, requestId: string, respondBy: Date) {
    await this.db.client.requestVendor.updateMany({
      where: { requestId, status: { in: ['invited', 'viewed'] } },
      data: { respondBy, remindedAt: null },
    });
  }

  /** After a pause, vendors who have not answered get their full time again. */
  async renewDeadline(actor: UserActor, requestId: string, respondBy: Date) {
    await this.db.client.requestVendor.updateMany({
      where: { requestId, request: scope(actor), status: { in: ['invited', 'viewed'] } },
      data: { respondBy, remindedAt: null },
    });
  }

  // ── background ────────────────────────────────────────────────────
  openPastDeadline(now: Date) {
    return this.db.client.tripRequest.findMany({
      where: {
        status: 'open_for_quotes',
        vendors: { none: { status: { in: ['invited', 'viewed'] }, respondBy: { gt: now } } },
        vendorQuotations: { none: { status: 'submitted' } },
      },
      include: { destination: { select: { name: true } } },
      take: 200,
    });
  }
  deadlinesNear(now: Date, until: Date) {
    return this.db.client.requestVendor.findMany({
      where: {
        status: { in: ['invited', 'viewed'] },
        remindedAt: null,
        respondBy: { gt: now, lte: until },
        request: { status: { in: ['open_for_quotes', 'quotes_received'] } },
      },
      include: { request: { include: { destination: { select: { name: true } } } } },
      take: 200,
    });
  }
  async markReminded(requestId: string, vendorId: string) {
    const { count } = await this.db.client.requestVendor.updateMany({
      where: { requestId, vendorId, remindedAt: null },
      data: { remindedAt: new Date() },
    });
    return count === 1;
  }
  async removeOldDrafts(before: Date) {
    const old = { status: 'draft' as const, updatedAt: { lt: before } };
    await this.db.client.traveller.deleteMany({ where: { request: old } });
    await this.db.client.tripRequest.deleteMany({ where: old });
  }
}

export type UserRequestRow = NonNullable<Awaited<ReturnType<TripRequestsRepository['findForUser']>>>;
export type VendorRequestRow = NonNullable<Awaited<ReturnType<TripRequestsRepository['findForVendor']>>>;
export type AdminRequestRow = NonNullable<Awaited<ReturnType<TripRequestsRepository['adminFind']>>>;
