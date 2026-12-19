import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { HOUR, formatDateTime } from '../../common/time/time.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { ChatService } from '../chat/chat.service.js';
import { TripRequestsRepository, type AdminRequestRow } from '../trip-requests/trip-requests.repository.js';
import type { TodayDto, TodayItemDto } from './today.dto.js';

@Injectable()
export class TodayService {
  constructor(
    private readonly trips: TripRequestsRepository,
    private readonly bookings: BookingsService,
    private readonly chats: ChatService,
  ) {}

  async get(actor: AdminActor): Promise<TodayDto> {
    const [rows, unpaid, alerts] = await Promise.all([
      this.trips.adminByStatus(actor, [
        'pending_admin',
        'open_for_quotes',
        'quotes_received',
        'date_change_requested',
        'quotation_sent',
        'changes_requested',
        'expired',
        'no_quotes',
      ]),
      this.bookings.adminList(actor, { status: 'awaiting_payment', limit: 100 }),
      this.chats.alerts(actor, false),
    ]);
    const queue: TodayItemDto[] = [];
    let waitingOnOthers = 0;
    for (const r of rows) {
      const move = moveFor(r);
      if (!move) waitingOnOthers++;
      else
        queue.push({
          kind: move[0],
          detail: move[1],
          reference: r.reference,
          destination: r.destination?.name ?? '',
          departAt: r.departAt,
          timezone: r.destination?.timezone ?? null,
          people: r.adults + r.children + r.infants,
          since: r.updatedAt,
          requestId: r.id,
          bookingId: null,
          chatId: null,
        });
    }
    for (const b of unpaid.items)
      queue.push({
        kind: 'payment',
        detail: 'Accepted, not paid',
        reference: b.reference,
        destination: b.destination,
        departAt: b.departAt,
        timezone: b.timezone,
        people: b.travellers.length,
        since: b.createdAt,
        requestId: b.requestId,
        bookingId: b.id,
        chatId: null,
      });
    for (const a of alerts.items)
      queue.push({
        kind: 'alert',
        detail: `${a.senderName} tried to share contact details`,
        reference: a.reference,
        destination: '',
        departAt: null,
        timezone: null,
        people: null,
        since: a.createdAt,
        requestId: null,
        bookingId: null,
        chatId: a.chatId,
      });
    queue.sort((a, b) => a.since.getTime() - b.since.getTime());
    const n = (...kinds: TodayItemDto['kind'][]) => queue.filter((q) => kinds.includes(q.kind)).length;
    return {
      counts: {
        toFinalise: n('finalise', 'changes'),
        expiring: n('expiring', 'expired'),
        toConfirm: n('payment'),
        alerts: n('alert'),
      },
      queue,
      waitingOnOthers,
    };
  }
}

/** What the admin has to do for a trip, or null when it is someone else's turn. */
function moveFor(r: AdminRequestRow): [TodayItemDto['kind'], string] | null {
  const quoted = r.vendors.filter((v) => v.status === 'quoted').length;
  switch (r.status) {
    case 'pending_admin':
      return ['release', 'Waiting for you to send it to vendors'];
    case 'quotes_received':
      return ['finalise', `${quoted} of ${r.vendors.length} vendor quotations in`];
    case 'changes_requested':
      return ['changes', 'The traveller asked for changes or a new date'];
    case 'no_quotes':
      return ['no_quotes', r.vendors.length ? 'No quotations, deadline passed' : 'No vendor for this destination yet'];
    case 'expired':
      return ['expired', 'The quotation expired without an answer'];
    case 'quotation_sent': {
      const until = r.finalQuotations.find((q) => q.status === 'sent')?.validUntil;
      return until && until.getTime() - Date.now() < 12 * HOUR
        ? ['expiring', `Quotation valid until ${formatDateTime(until, 'Asia/Kolkata')}`]
        : null;
    }
    default:
      return null;
  }
}
