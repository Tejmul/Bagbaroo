import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor, VendorActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { BookingStatus, PaymentStatus, Prisma } from '../../generated/prisma/client.js';
import type { BookingsQuery } from './bookings.dto.js';

const full = {
  request: { include: { destination: true, user: true, travellers: { orderBy: { position: 'asc' } } } },
  vendor: { include: { profile: { select: { id: true, email: true } } } },
  finalQuotation: { select: { source: { select: { total: true, currency: true } } } },
  itinerary: { where: { deletedAt: null }, orderBy: { startsAt: 'asc' } },
  payments: { orderBy: { recordedAt: 'asc' } },
  chat: { select: { id: true } },
} satisfies Prisma.BookingInclude;

const ownedBy = (actor: VendorActor | AdminActor): Prisma.BookingWhereInput =>
  actor.role === 'admin' ? {} : { vendorId: actor.vendorId };

@Injectable()
export class BookingsRepository {
  constructor(private readonly db: Db) {}

  listForUser(actor: UserActor) {
    return this.db.client.booking.findMany({
      where: { request: { userId: actor.profileId } },
      include: full,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  findForUser(actor: UserActor, id: string) {
    return this.db.client.booking.findFirst({ where: { id, request: { userId: actor.profileId } }, include: full });
  }
  listForVendor(actor: VendorActor) {
    return this.db.client.booking.findMany({
      where: { vendorId: actor.vendorId },
      include: full,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  adminList(_actor: AdminActor, q: BookingsQuery) {
    return this.db.client.booking.findMany({
      where: { status: q.status, paymentStatus: q.paymentStatus },
      include: full,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...pageArgs(q),
    });
  }
  /** For the two roles that run trips: a vendor reaches only its own, the admin reaches all. */
  findManaged(actor: VendorActor | AdminActor, id: string) {
    return this.db.client.booking.findFirst({ where: { id, ...ownedBy(actor) }, include: full });
  }

  create(data: {
    reference: string;
    requestId: string;
    finalQuotationId: string;
    vendorId: string | null;
    amount: number;
    currency: string;
  }) {
    return this.db.client.booking.create({ data });
  }

  /** Moves a booking only if it is still exactly as it was read, so two clicks cannot both count. */
  async adminChange(
    _actor: AdminActor,
    id: string,
    seen: { status: BookingStatus; paymentStatus: PaymentStatus; updatedAt: Date },
    data: { status?: BookingStatus; paymentStatus?: PaymentStatus; vendorId?: string; cancelledReason?: string },
  ) {
    const { count } = await this.db.client.booking.updateMany({
      where: { id, status: seen.status, paymentStatus: seen.paymentStatus, updatedAt: seen.updatedAt },
      data,
    });
    return count === 1;
  }
  async adminAddPayment(
    actor: AdminActor,
    data: { bookingId: string; amount: number; currency: string; note: string },
  ) {
    await this.db.client.payment.create({ data: { ...data, kind: 'manual', recordedBy: actor.profileId } });
  }
  adminActiveVendor(_actor: AdminActor, id: string) {
    return this.db.client.vendor.findFirst({
      where: { id, status: 'active' },
      select: { id: true, profileId: true, companyName: true },
    });
  }

  addItem(
    actor: VendorActor | AdminActor,
    bookingId: string,
    data: Omit<Prisma.ItineraryItemUncheckedCreateInput, 'bookingId' | 'createdBy'>,
  ) {
    return this.db.client.itineraryItem.create({ data: { ...data, createdBy: actor.profileId, bookingId } });
  }
  /** Both ids must belong together, and the booking must be the caller's (SECURITY.md 2.2). */
  async changeItem(
    actor: VendorActor | AdminActor,
    bookingId: string,
    itemId: string,
    data: Prisma.ItineraryItemUncheckedUpdateManyInput,
  ) {
    const { count } = await this.db.client.itineraryItem.updateMany({
      where: { id: itemId, deletedAt: null, bookingId, booking: ownedBy(actor) },
      data,
    });
    return count === 1;
  }
  findItem(actor: VendorActor | AdminActor, bookingId: string, itemId: string) {
    return this.db.client.itineraryItem.findFirst({
      where: { id: itemId, deletedAt: null, bookingId, booking: ownedBy(actor) },
    });
  }

  // ── background ────────────────────────────────────────────────────
  async startDue(now: Date) {
    await this.db.client.booking.updateMany({
      where: { status: 'confirmed', request: { departAt: { lte: now } } },
      data: { status: 'in_progress' },
    });
  }
  async completeDue(now: Date) {
    const running = await this.db.client.booking.findMany({
      where: { status: 'in_progress' },
      select: { id: true, request: { select: { departAt: true, nights: true } } },
    });
    const ended = running
      .filter(
        (b) =>
          b.request.departAt && b.request.departAt.getTime() + (b.request.nights ?? 0) * 86_400_000 <= now.getTime(),
      )
      .map((b) => b.id);
    if (ended.length)
      await this.db.client.booking.updateMany({
        where: { id: { in: ended }, status: 'in_progress' },
        data: { status: 'completed' },
      });
  }
}

export type BookingRow = NonNullable<Awaited<ReturnType<BookingsRepository['findManaged']>>>;
