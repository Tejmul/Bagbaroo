import { Inject, Injectable } from '@nestjs/common';
import type { Actor, AdminActor, Role } from '../../common/auth/actor.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid, notFound } from '../../common/errors/app-error.js';
import { maskContacts } from '../../common/masking/masking.js';
import type { PageQuery } from '../../common/pagination/pagination.dto.js';
import { toPage } from '../../common/pagination/pagination.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { Realtime } from '../../common/realtime/realtime.js';
import { ENV, type Env } from '../../config/env.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { NotificationsRepository } from '../notifications/notifications.repository.js';
import { Notifier } from '../notifications/notifier.js';
import type {
  ChatAlertListDto,
  ChatDto,
  ChatListDto,
  ItineraryItemDto,
  MessageDto,
  MessageListDto,
  SendMessageDto,
} from './chat.dto.js';
import { toChat, toItineraryItem, toMessage } from './chat.mapper.js';
import { ChatRepository, type MessageRow } from './chat.repository.js';

export const ALIAS = { user: 'Traveller', vendor: 'Trip Partner' } as const;

@Injectable()
export class ChatService {
  constructor(
    private readonly repo: ChatRepository,
    private readonly files: FilesService,
    private readonly limiter: RateLimiter,
    private readonly realtime: Realtime,
    private readonly notifier: Notifier,
    private readonly notices: NotificationsRepository,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
    @Inject(ENV) private readonly env: Env,
  ) {}

  aliasFor = (role: Role) => (role === 'admin' ? this.env.BUSINESS_NAME : ALIAS[role]);

  async list(actor: Actor): Promise<ChatListDto> {
    const rows = await this.repo.listForMember(actor);
    const items = await Promise.all(
      rows.map(async (c) => {
        const me = c.members.find((m) => m.profileId === actor.profileId);
        const last = c.messages[0];
        return {
          id: c.id,
          reference: c.booking.reference,
          destination: c.booking.request.destination?.name ?? '',
          timezone: c.booking.request.destination?.timezone ?? 'UTC',
          departAt: c.booking.request.departAt,
          lastMessage: last ? last.body || 'File' : '',
          lastMessageAt: last?.createdAt ?? null,
          unread: await this.repo.unread(actor, c.id, me?.lastReadAt ?? null),
          ...(actor.role === 'admin' && { travellerName: c.booking.request.user.displayName }),
        };
      }),
    );
    return { items: items.sort((a, b) => (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0)) };
  }

  async get(actor: Actor, id: string): Promise<ChatDto> {
    return toChat(found(await this.repo.findForMember(actor, id)), actor);
  }

  async messages(actor: Actor, id: string, q: PageQuery): Promise<MessageListDto> {
    found(await this.repo.findForMember(actor, id));
    const rows = await this.repo.messages(actor, id, q);
    const files = await this.files.describe(rows.flatMap((m) => m.fileIds));
    return toPage(rows, q, (m) => toMessage(m, actor, files));
  }

  async markRead(actor: Actor, id: string) {
    if (!(await this.repo.markRead(actor, id))) throw notFound();
    await this.notices.readForChat(actor, id);
    const chat = found(await this.repo.findForMember(actor, id));
    const alias = chat.members.find((m) => m.profileId === actor.profileId)!.alias;
    for (const m of chat.members)
      if (m.profileId !== actor.profileId)
        this.realtime.toProfile(m.profileId, 'chat:read', { chatId: id, alias, at: new Date() });
  }

  /** Used by both the socket and the HTTP fallback. Membership is checked again for every message. */
  async send(actor: Actor, chatId: string, { body, fileIds = [], clientId }: SendMessageDto): Promise<MessageDto> {
    const chat = found(await this.repo.findForMember(actor, chatId));
    await this.limiter.hit(`chat:${actor.profileId}`, { max: 20, seconds: 60 });
    const repeat = await this.repo.byClientId(actor, chatId, clientId);
    if (repeat) return this.shape(repeat, actor);
    if (chat.booking.status === 'cancelled') throw conflict('This trip was cancelled, so the chat is closed.');
    if (!body && !fileIds.length) throw invalid({ body: 'Write a message.' });
    const files = await this.files.attachable(actor, fileIds, 'chat_attachment', chatId);

    const masked = actor.role === 'admin' ? { text: body, kinds: [] } : maskContacts(body);
    const alias = chat.members.find((m) => m.profileId === actor.profileId)!.alias;
    const hidden = masked.kinds.length > 0;
    return this.tx.run(async () => {
      const message = await this.repo.addMessage({
        chatId,
        senderId: actor.profileId,
        senderAlias: alias,
        kind: files.length ? 'file' : 'text',
        body: masked.text,
        fileIds: files.map((f) => f.id),
        clientId,
        ...(hidden && { bodyOriginal: body, wasMasked: true, alerts: masked.kinds }),
      });
      if (hidden) {
        await this.audit.record(actor, 'chat.contact_hidden', 'chat', chatId, {
          after: { messageId: message.id, kinds: masked.kinds },
        });
        await this.notifier.contactsHidden(chatId, alias);
      }
      const destination = chat.booking.request.destination?.name ?? '';
      for (const m of chat.members)
        if (m.profileId !== actor.profileId) await this.notifier.chatMessage(m.profileId, chatId, alias, destination);
      await this.broadcast(message, chat.members);
      return this.shape(message, actor);
    });
  }

  private async shape(message: MessageRow, viewer: { profileId: string; role: Role }) {
    return toMessage(message, viewer, await this.files.describe(message.fileIds));
  }

  /** Every member receives the message in the shape their own role may see. */
  private async broadcast(message: MessageRow, members: { profileId: string; profile: { role: Role } }[]) {
    const files = await this.files.describe(message.fileIds);
    await this.tx.afterCommit(() => {
      for (const m of members)
        this.realtime.toProfile(
          m.profileId,
          'message:new',
          toMessage(message, { profileId: m.profileId, role: m.profile.role }, files),
        );
    });
  }

  // ── called by bookings, inside their transaction ──────────────────

  async open(bookingId: string, people: { profileId: string; role: Role }[], firstMessage: string): Promise<string> {
    const chat = await this.repo.create(
      bookingId,
      people.map((p) => ({ profileId: p.profileId, alias: this.aliasFor(p.role) })),
    );
    await this.system(bookingId, firstMessage);
    return chat.id;
  }
  async system(bookingId: string, body: string, kind: 'system' | 'itinerary' = 'system', by?: Actor) {
    const chat = await this.repo.byBooking(bookingId);
    if (!chat) return;
    const message = await this.repo.addMessage({
      chatId: chat.id,
      senderId: by?.profileId ?? null,
      senderAlias: by ? this.aliasFor(by.role) : '',
      kind,
      body,
    });
    await this.broadcast(message, chat.members);
  }
  async itineraryChanged(bookingId: string, items: ItineraryItemDto[]) {
    const chat = await this.repo.byBooking(bookingId);
    if (!chat) return;
    const payload = { chatId: chat.id, items: items.map(toItineraryItem) };
    await this.tx.afterCommit(() => {
      for (const m of chat.members) this.realtime.toProfile(m.profileId, 'itinerary:updated', payload);
    });
  }
  async replaceVendor(bookingId: string, oldProfileId: string | null, newProfileId: string) {
    const chat = await this.repo.byBooking(bookingId);
    if (chat) await this.repo.swapMember(chat.id, oldProfileId, { profileId: newProfileId, alias: ALIAS.vendor });
  }

  // ── admin alerts ──────────────────────────────────────────────────

  async alerts(actor: AdminActor, resolved: boolean): Promise<ChatAlertListDto> {
    return {
      items: (await this.repo.adminAlerts(actor, resolved)).map((a) => ({
        id: a.id,
        kind: a.kind,
        chatId: a.message.chatId,
        reference: a.message.chat.booking.reference,
        senderName: a.message.sender?.vendor?.companyName || a.message.sender?.displayName || '',
        senderRole: a.message.sender?.role ?? 'user',
        text: a.message.bodyOriginal ?? a.message.body,
        createdAt: a.createdAt,
        resolvedAt: a.resolvedAt,
      })),
    };
  }
  async resolveAlert(actor: AdminActor, id: string) {
    found(await this.repo.adminResolveAlert(actor, id));
    await this.audit.record(actor, 'chat.alert_resolved', 'chat_alert', id);
  }
}
