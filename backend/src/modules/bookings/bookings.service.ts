import { Injectable } from '@nestjs/common';
import type { AdminActor, Role, UserActor, VendorActor } from '../../common/auth/actor.js';
import { randomCode } from '../../common/crypto/crypto.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid, notFound } from '../../common/errors/app-error.js';
import { maskContacts } from '../../common/masking/masking.js';
import { toPage } from '../../common/pagination/pagination.js';
import { formatDateTime, formatMoney } from '../../common/time/time.js';
import { AuditService } from '../audit/audit.service.js';
import { ChatService } from '../chat/chat.service.js';
import { Notifier, type TripFacts } from '../notifications/notifier.js';
import type {
  AdminBookingDto,
  AdminBookingListDto,
  BookingsQuery,
  CreateItineraryItemDto,
  RecordPaymentDto,
  UpdateItineraryItemDto,
  UserBookingDto,
  VendorBookingDto,
} from './bookings.dto.js';
import { toAdminBooking, toUserBooking, toVendorBooking } from './bookings.mapper.js';
import { BookingsRepository, type BookingRow } from './bookings.repository.js';

type Manager = VendorActor | AdminActor;

const facts = (b: BookingRow): TripFacts => ({
  requestId: b.requestId,
  reference: b.reference,
  destination: b.request.destination?.name ?? '',
  userId: b.request.userId,
});

@Injectable()
export class BookingsService {
  constructor(
    private readonly repo: BookingsRepository,
    private readonly chat: ChatService,
    private readonly notifier: Notifier,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
  ) {}

  listForUser = async (actor: UserActor): Promise<UserBookingDto[]> =>
    (await this.repo.listForUser(actor)).map(toUserBooking);
  getForUser = async (actor: UserActor, id: string): Promise<UserBookingDto> =>
    toUserBooking(found(await this.repo.findForUser(actor, id)));
  listForVendor = async (actor: VendorActor): Promise<VendorBookingDto[]> =>
    (await this.repo.listForVendor(actor)).map(toVendorBooking);
  getForVendor = async (actor: VendorActor, id: string): Promise<VendorBookingDto> =>
    toVendorBooking(found(await this.repo.findManaged(actor, id)));
  adminList = async (actor: AdminActor, q: BookingsQuery): Promise<AdminBookingListDto> =>
    toPage(await this.repo.adminList(actor, q), q, toAdminBooking);
  adminGet = async (actor: AdminActor, id: string): Promise<AdminBookingDto> =>
    toAdminBooking(found(await this.repo.findManaged(actor, id)));

  /** Called inside the acceptance transaction. The amount comes from the quotation row, never from a client. */
  async createFromAcceptance(
    actor: UserActor,
    data: { requestId: string; finalQuotationId: string; vendorId: string | null; amount: number; currency: string },
  ): Promise<string> {
    const booking = await this.repo.create({ reference: `BK-${randomCode(6)}`, ...data });
    await this.audit.record(actor, 'booking.created', 'booking', booking.id, {
      after: { reference: booking.reference },
    });
    return booking.id;
  }

  recordPayment(actor: AdminActor, id: string, body: RecordPaymentDto): Promise<AdminBookingDto> {
    return this.tx.run(async () => {
      const b = found(await this.repo.findManaged(actor, id));
      if (b.status === 'cancelled') throw conflict('This booking was cancelled.');
      if (b.paymentStatus === 'paid') throw conflict('This booking is already paid in full.');
      const paid = b.payments.reduce((sum, p) => sum + p.amount, 0);
      const due = b.amount - paid;
      if (body.amount > due) throw invalid({ amount: `At most ${formatMoney(due, b.currency)} is still due.` });
      if (body.kind === 'full' && body.amount !== due)
        throw invalid({ amount: `A full payment must be exactly ${formatMoney(due, b.currency)}.` });
      const paymentStatus = body.amount === due ? 'paid' : 'advance';
      const opens = b.status === 'awaiting_payment';
      if (!(await this.repo.adminChange(actor, id, b, { paymentStatus, ...(opens && { status: 'confirmed' }) })))
        throw conflict('This booking has just changed. Please check it again.');
      await this.repo.adminAddPayment(actor, {
        bookingId: id,
        amount: body.amount,
        currency: b.currency,
        note: body.note,
      });
      await this.audit.record(actor, 'payment.recorded', 'booking', id, {
        before: { paymentStatus: b.paymentStatus },
        after: { paymentStatus, amount: body.amount },
      });
      if (opens) await this.confirm(actor, b);
      return this.adminGet(actor, id);
    });
  }

  private async confirm(actor: AdminActor, b: BookingRow) {
    const people: { profileId: string; role: Role }[] = [
      { profileId: b.request.userId, role: 'user' },
      { profileId: actor.profileId, role: 'admin' },
    ];
    if (b.vendor) people.push({ profileId: b.vendor.profile.id, role: 'vendor' });
    const where = b.request.destination;
    await this.chat.open(
      b.id,
      people,
      `Booking confirmed. ${where?.name}, ${formatDateTime(b.request.departAt!, where?.timezone ?? 'UTC')}, ${b.request.nights} nights.`,
    );
    await this.notifier.bookingConfirmed(facts(b), b.id, b.vendorId ? [b.vendorId] : []);
  }

  assignVendor(actor: AdminActor, id: string, vendorId: string): Promise<AdminBookingDto> {
    return this.tx.run(async () => {
      const b = found(await this.repo.findManaged(actor, id));
      if (b.status !== 'awaiting_payment' && b.status !== 'confirmed')
        throw conflict('The trip partner can only be changed before the trip starts.');
      const vendor = await this.repo.adminActiveVendor(actor, vendorId);
      if (!vendor) throw invalid({ vendorId: 'Choose an active vendor.' });
      if (b.vendorId === vendorId) return toAdminBooking(b);
      if (!(await this.repo.adminChange(actor, id, b, { vendorId })))
        throw conflict('This booking has just changed. Please check it again.');
      await this.chat.replaceVendor(id, b.vendor?.profile.id ?? null, vendor.profileId);
      await this.audit.record(actor, 'booking.vendor_changed', 'booking', id, {
        before: { vendorId: b.vendorId },
        after: { vendorId },
      });
      if (b.status === 'confirmed') await this.notifier.vendorJoinedBooking(facts(b), id, vendorId);
      return this.adminGet(actor, id);
    });
  }

  cancel(actor: AdminActor, id: string, reason: string): Promise<AdminBookingDto> {
    return this.tx.run(async () => {
      const b = found(await this.repo.findManaged(actor, id));
      if (b.status === 'cancelled') return toAdminBooking(b);
      if (b.status === 'completed') throw conflict('This trip is already finished.');
      if (!(await this.repo.adminChange(actor, id, b, { status: 'cancelled', cancelledReason: reason })))
        throw conflict('This booking has just changed. Please check it again.');
      await this.chat.system(id, 'This trip has been cancelled.');
      await this.audit.record(actor, 'booking.cancelled', 'booking', id, {
        before: { status: b.status },
        after: { reason },
      });
      await this.notifier.bookingCancelled(facts(b), id, b.vendorId ? [b.vendorId] : []);
      return this.adminGet(actor, id);
    });
  }

  // ── itinerary ─────────────────────────────────────────────────────

  private async editable(actor: Manager, bookingId: string) {
    const b = found(await this.repo.findManaged(actor, bookingId));
    if (b.status !== 'confirmed' && b.status !== 'in_progress')
      throw conflict('The itinerary can be changed once the trip is confirmed.');
    return b;
  }
  /** Text a vendor writes here reaches the user, so it is masked like a chat message. */
  private clean(actor: Manager, text: string) {
    return actor.role === 'admin' ? text : maskContacts(text).text;
  }
  private assertOrder(startsAt: Date, endsAt: Date | null) {
    if (endsAt && endsAt <= startsAt) throw invalid({ endsAt: 'The end must be after the start.' });
  }

  addItem(actor: Manager, bookingId: string, body: CreateItineraryItemDto): Promise<void> {
    return this.tx.run(async () => {
      const b = await this.editable(actor, bookingId);
      const startsAt = new Date(body.startsAt);
      const endsAt = body.endsAt ? new Date(body.endsAt) : null;
      this.assertOrder(startsAt, endsAt);
      const title = this.clean(actor, body.title);
      const details = this.clean(actor, body.details);
      await this.repo.addItem(actor, bookingId, { startsAt, endsAt, title, details, kind: body.kind });
      await this.chat.system(
        bookingId,
        `${formatDateTime(startsAt, b.request.destination?.timezone ?? 'UTC')}: ${title}${details && `. ${details}`}`,
        'itinerary',
        actor,
      );
      await this.announce(actor, bookingId);
    });
  }
  updateItem(actor: Manager, bookingId: string, itemId: string, body: UpdateItineraryItemDto): Promise<void> {
    return this.tx.run(async () => {
      await this.editable(actor, bookingId);
      const item = found(await this.repo.findItem(actor, bookingId, itemId));
      const startsAt = body.startsAt ? new Date(body.startsAt) : item.startsAt;
      const endsAt = body.endsAt ? new Date(body.endsAt) : item.endsAt;
      this.assertOrder(startsAt, endsAt);
      const changed = await this.repo.changeItem(actor, bookingId, itemId, {
        startsAt,
        endsAt,
        kind: body.kind,
        ...(body.title !== undefined && { title: this.clean(actor, body.title) }),
        ...(body.details !== undefined && { details: this.clean(actor, body.details) }),
      });
      if (!changed) throw notFound();
      await this.announce(actor, bookingId);
    });
  }
  removeItem(actor: Manager, bookingId: string, itemId: string): Promise<void> {
    return this.tx.run(async () => {
      await this.editable(actor, bookingId);
      if (!(await this.repo.changeItem(actor, bookingId, itemId, { deletedAt: new Date() }))) throw notFound();
      await this.announce(actor, bookingId);
    });
  }
  private async announce(actor: Manager, bookingId: string) {
    await this.audit.record(actor, 'itinerary.changed', 'booking', bookingId);
    await this.chat.itineraryChanged(bookingId, found(await this.repo.findManaged(actor, bookingId)).itinerary);
  }

  /** Trips begin and end by the clock. Safe to run any number of times. */
  async moveByClock(now: Date) {
    await this.repo.startDue(now);
    await this.repo.completeDue(now);
  }
}
