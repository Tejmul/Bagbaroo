import { Inject, Injectable } from '@nestjs/common';
import { Transactions } from '../../common/db/transactions.js';
import { Realtime } from '../../common/realtime/realtime.js';
import { ENV, type Env } from '../../config/env.js';
import { EmailProvider } from '../../integrations/email/email.provider.js';
import { SmsProvider, type SmsTemplate } from '../../integrations/sms/sms.provider.js';
import type { NotificationTargetDto } from './notifications.dto.js';
import { NotificationsRepository } from './notifications.repository.js';
import { toNotificationDto } from './notifications.service.js';

/** The facts a message may use. It has no field for a person or company, so no text can name the other side. */
export interface TripFacts {
  requestId: string;
  reference: string;
  destination: string;
  userId: string;
}

interface Notice {
  type: string;
  title: string;
  body: string;
  target: NotificationTargetDto | null;
  /** Page the email button opens. */
  path: string;
}
type Channel = 'in-app' | 'email' | 'sms';

/** One method per row of the notification table in PLAN.md. */
@Injectable()
export class Notifier {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly tx: Transactions,
    private readonly realtime: Realtime,
    private readonly email: EmailProvider,
    private readonly sms: SmsProvider,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async requestSent(t: TripFacts, vendorIds: string[], held = false) {
    await this.user(t, {
      type: 'request.sent',
      title: 'Request sent',
      body: `We are preparing your quotation for ${t.destination}.`,
    });
    await this.admin(
      {
        type: 'request.sent',
        title: `New request: ${t.destination}`,
        body: held
          ? `${t.reference} is waiting for you to release it to vendors.`
          : !vendorIds.length
            ? `${t.reference} has no vendor yet. Please invite one.`
            : `${t.reference} has been sent to ${vendorIds.length} vendor${vendorIds.length === 1 ? '' : 's'}.`,
        ...adminRequest(t),
      },
      ['in-app', 'email'],
    );
    await this.vendorsInvited(t, vendorIds);
  }
  async vendorsInvited(t: TripFacts, vendorIds: string[]) {
    await this.vendors(
      vendorIds,
      {
        type: 'request.invited',
        title: `New request: ${t.destination}`,
        body: `Trip ${t.reference} is waiting for your quotation.`,
        ...vendorRequest(t),
      },
      ['in-app', 'email'],
    );
  }
  async newDateNeeded(t: TripFacts) {
    await this.user(
      t,
      {
        type: 'date.requested',
        title: 'Please choose a new date',
        body: `Your date for ${t.destination} is not available.`,
      },
      'newDateNeeded',
    );
  }
  async dateConfirmed(t: TripFacts, vendorIds: string[]) {
    await this.admin(
      {
        type: 'date.confirmed',
        title: `New date chosen: ${t.destination}`,
        body: `The date for ${t.reference} has changed.`,
        ...adminRequest(t),
      },
      ['in-app'],
    );
    await this.vendors(
      vendorIds,
      {
        type: 'date.confirmed',
        title: `Date changed: ${t.destination}`,
        body: `Trip ${t.reference} has a new date. Please check your quotation.`,
        ...vendorRequest(t),
      },
      ['in-app'],
    );
  }
  async vendorQuotationSent(t: TripFacts) {
    await this.admin(
      {
        type: 'quotation.received',
        title: `Quotation received: ${t.destination}`,
        body: `A vendor has sent a quotation for ${t.reference}.`,
        ...adminRequest(t),
      },
      ['in-app', 'email'],
    );
  }
  async vendorDeadlineNear(t: TripFacts, vendorId: string) {
    await this.vendors(
      [vendorId],
      {
        type: 'deadline.near',
        title: `Quotation due soon: ${t.destination}`,
        body: `Trip ${t.reference} closes for quotations in a few hours.`,
        ...vendorRequest(t),
      },
      ['email'],
    );
  }
  async noQuotations(t: TripFacts) {
    await this.admin(
      {
        type: 'request.no_quotes',
        title: `No quotations: ${t.destination}`,
        body: `The deadline for ${t.reference} has passed without a quotation.`,
        ...adminRequest(t),
      },
      ['in-app', 'email'],
    );
  }
  async quotationSent(t: TripFacts) {
    await this.user(
      t,
      {
        type: 'quotation.sent',
        title: 'Your quotation is ready',
        body: `Open it to see the plan and price for ${t.destination}.`,
      },
      'quotationReady',
    );
  }
  async quotationExpiring(t: TripFacts) {
    await this.user(
      t,
      {
        type: 'quotation.expiring',
        title: 'Your quotation expires soon',
        body: `Please decide on your trip to ${t.destination}.`,
      },
      'quotationExpiring',
    );
    await this.admin(
      {
        type: 'quotation.expiring',
        title: `Quotation expiring: ${t.destination}`,
        body: `${t.reference} has not been answered yet.`,
        ...adminRequest(t),
      },
      ['in-app'],
    );
  }
  async quotationExpired(t: TripFacts) {
    await this.user(t, {
      type: 'quotation.expired',
      title: 'Your quotation has expired',
      body: `Message us if you still want to travel to ${t.destination}.`,
    });
    await this.admin(
      {
        type: 'quotation.expired',
        title: `Quotation expired: ${t.destination}`,
        body: `${t.reference} was not answered in time.`,
        ...adminRequest(t),
      },
      ['in-app'],
    );
  }
  async accepted(t: TripFacts, bookingId: string, selectedVendorIds: string[], otherVendorIds: string[]) {
    await this.admin(
      {
        type: 'quotation.accepted',
        title: `Accepted: ${t.destination}`,
        body: `${t.reference} has been accepted and is waiting for payment.`,
        target: { kind: 'booking', id: bookingId },
        path: `/admin/bookings/${bookingId}`,
      },
      ['in-app', 'email'],
    );
    await this.vendors(
      selectedVendorIds,
      {
        type: 'vendor.selected',
        title: `You won the trip: ${t.destination}`,
        body: `Your quotation for ${t.reference} was chosen.`,
        target: { kind: 'booking', id: bookingId },
        path: `/vendor/trips/${bookingId}`,
      },
      ['in-app', 'email'],
    );
    await this.notSelected(t, otherVendorIds);
  }
  async notSelected(t: TripFacts, vendorIds: string[]) {
    await this.vendors(
      vendorIds,
      {
        type: 'vendor.not_selected',
        title: `Not selected: ${t.destination}`,
        body: `Your quotation for ${t.reference} was not selected this time.`,
        ...vendorRequest(t),
      },
      ['in-app', 'email'],
    );
  }
  async changesRequested(t: TripFacts) {
    await this.admin(
      {
        type: 'quotation.changes_requested',
        title: `Changes asked for: ${t.destination}`,
        body: `The traveller wants changes to ${t.reference}.`,
        ...adminRequest(t),
      },
      ['in-app', 'email'],
    );
  }
  async declined(t: TripFacts, vendorIds: string[]) {
    await this.admin(
      {
        type: 'quotation.declined',
        title: `Declined: ${t.destination}`,
        body: `The quotation for ${t.reference} was declined.`,
        ...adminRequest(t),
      },
      ['in-app', 'email'],
    );
    await this.notSelected(t, vendorIds);
  }
  async requestClosed(t: TripFacts, vendorIds: string[], by: 'user' | 'admin') {
    if (by === 'admin')
      await this.user(t, {
        type: 'request.closed',
        title: 'Your request was closed',
        body: `Your request for ${t.destination} has been closed.`,
      });
    else
      await this.admin(
        {
          type: 'request.cancelled',
          title: `Cancelled: ${t.destination}`,
          body: `${t.reference} was cancelled by the traveller.`,
          ...adminRequest(t),
        },
        ['in-app'],
      );
    await this.vendors(
      vendorIds,
      {
        type: 'request.closed',
        title: `Request closed: ${t.destination}`,
        body: `Trip ${t.reference} no longer needs a quotation.`,
        ...vendorRequest(t),
      },
      ['in-app'],
    );
  }
  async bookingConfirmed(t: TripFacts, bookingId: string, vendorIds: string[]) {
    await this.user(
      t,
      { type: 'booking.confirmed', title: 'Your trip is confirmed', body: `Your chat for ${t.destination} is open.` },
      'bookingConfirmed',
    );
    await this.vendors(
      vendorIds,
      {
        type: 'booking.confirmed',
        title: `Trip confirmed: ${t.destination}`,
        body: `Trip ${t.reference} is confirmed and the chat is open.`,
        target: { kind: 'booking', id: bookingId },
        path: `/vendor/trips/${bookingId}`,
      },
      ['in-app', 'email'],
    );
  }
  async vendorJoinedBooking(t: TripFacts, bookingId: string, vendorId: string) {
    await this.vendors(
      [vendorId],
      {
        type: 'booking.confirmed',
        title: `Trip assigned to you: ${t.destination}`,
        body: `Trip ${t.reference} is confirmed and the chat is open.`,
        target: { kind: 'booking', id: bookingId },
        path: `/vendor/trips/${bookingId}`,
      },
      ['in-app', 'email'],
    );
  }
  async bookingCancelled(t: TripFacts, bookingId: string, vendorIds: string[]) {
    await this.user(t, {
      type: 'booking.cancelled',
      title: 'Your trip was cancelled',
      body: `Your booking for ${t.destination} has been cancelled.`,
    });
    await this.vendors(
      vendorIds,
      {
        type: 'booking.cancelled',
        title: `Trip cancelled: ${t.destination}`,
        body: `Trip ${t.reference} has been cancelled.`,
        target: { kind: 'booking', id: bookingId },
        path: `/vendor/trips/${bookingId}`,
      },
      ['in-app', 'email'],
    );
  }
  async chatMessage(profileId: string, chatId: string, from: string, destination: string) {
    if (await this.repo.hasUnreadForChat(profileId, chatId)) return;
    await this.deliver(
      profileId,
      {
        type: 'chat.message',
        title: `New message: ${destination}`,
        body: `${from} sent a message.`,
        target: { kind: 'chat', id: chatId },
        path: '/',
      },
      ['in-app'],
    );
  }
  async contactsHidden(chatId: string, alias: string) {
    await this.admin(
      {
        type: 'chat.alert',
        title: 'Contact details hidden',
        body: `${alias} tried to share contact details in a chat.`,
        target: { kind: 'chat', id: chatId },
        path: `/admin/messages/${chatId}`,
      },
      ['in-app'],
    );
  }
  async partnerApplied(applicationId: string) {
    await this.admin(
      {
        type: 'vendor.applied',
        title: 'New partner application',
        body: 'A company has asked to become a partner.',
        target: { kind: 'application', id: applicationId },
        path: '/admin/vendors',
      },
      ['in-app', 'email'],
    );
  }
  /** SECURITY.md 12: unusual events reach the admin by email. */
  async security(title: string, body: string) {
    await this.admin({ type: 'security', title, body, target: null, path: '/admin/activity' }, ['in-app', 'email']);
  }

  // ── delivery ──────────────────────────────────────────────────────

  private user(t: TripFacts, n: Pick<Notice, 'type' | 'title' | 'body'>, sms?: SmsTemplate) {
    const notice: Notice = { ...n, target: { kind: 'request', id: t.requestId }, path: `/trips/${t.requestId}` };
    return this.deliver(
      t.userId,
      notice,
      sms ? ['in-app', 'sms'] : ['in-app'],
      sms && { template: sms, reference: t.reference },
    );
  }
  private async admin(notice: Notice, channels: Channel[]) {
    const id = await this.repo.adminProfileId();
    if (id) await this.deliver(id, notice, channels);
  }
  private async vendors(vendorIds: string[], notice: Notice, channels: Channel[]) {
    if (!vendorIds.length) return;
    for (const id of await this.repo.vendorProfileIds(vendorIds)) await this.deliver(id, notice, channels);
  }

  private async deliver(
    profileId: string,
    n: Notice,
    channels: Channel[],
    sms?: { template: SmsTemplate; reference: string },
  ) {
    if (channels.includes('in-app')) {
      const row = await this.repo.create(profileId, n.type, { title: n.title, body: n.body, target: n.target });
      await this.tx.afterCommit(() => this.realtime.toProfile(profileId, 'notification:new', toNotificationDto(row)));
    }
    if (!channels.includes('email') && !sms) return;
    const contact = await this.repo.contact(profileId);
    if (channels.includes('email') && contact?.email) {
      const to = contact.email;
      await this.tx.afterCommit(() =>
        this.email.send({
          to,
          subject: n.title,
          lines: [n.body],
          button: { label: 'Open', url: this.env.FRONTEND_ORIGINS[0] + n.path },
        }),
      );
    }
    if (sms && contact?.phone) {
      const phone = contact.phone;
      await this.tx.afterCommit(() => this.sms.send(phone, sms.template, { reference: sms.reference }));
    }
  }
}

const adminRequest = (t: TripFacts) => ({
  target: { kind: 'request', id: t.requestId } as const,
  path: `/admin/requests/${t.requestId}`,
});
const vendorRequest = (t: TripFacts) => ({
  target: { kind: 'request', id: t.requestId } as const,
  path: `/vendor/requests/${t.requestId}`,
});
