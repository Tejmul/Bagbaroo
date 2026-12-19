import { Injectable } from '@nestjs/common';
import type { Actor, AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { PageQuery } from '../../common/pagination/pagination.dto.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { AlertKind, MessageKind, Prisma } from '../../generated/prisma/client.js';

const member = {
  profile: { select: { role: true, displayName: true, vendor: { select: { companyName: true } } } },
} satisfies Prisma.ChatMemberInclude;
const header = {
  members: { include: member, orderBy: { alias: 'asc' } },
  booking: {
    include: {
      itinerary: { where: { deletedAt: null }, orderBy: { startsAt: 'asc' } },
      request: {
        select: {
          id: true,
          departAt: true,
          nights: true,
          destination: { select: { name: true, timezone: true } },
          user: { select: { displayName: true } },
        },
      },
    },
  },
} satisfies Prisma.ChatInclude;
const sender = {
  sender: { select: { role: true, displayName: true, vendor: { select: { companyName: true } } } },
} satisfies Prisma.MessageInclude;

@Injectable()
export class ChatRepository {
  constructor(private readonly db: Db) {}

  /** A chat is reachable only through the caller's own membership, for every role. */
  findForMember(actor: Actor, id: string) {
    return this.db.client.chat.findFirst({
      where: { id, members: { some: { profileId: actor.profileId } } },
      include: header,
    });
  }
  listForMember(actor: Actor) {
    return this.db.client.chat.findMany({
      where: { members: { some: { profileId: actor.profileId } } },
      include: { ...header, messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  unread(actor: Actor, chatId: string, since: Date | null) {
    return this.db.client.message.count({
      where: {
        chatId,
        chat: { members: { some: { profileId: actor.profileId } } },
        OR: [{ senderId: null }, { senderId: { not: actor.profileId } }],
        ...(since && { createdAt: { gt: since } }),
      },
    });
  }
  messages(actor: Actor, chatId: string, q: PageQuery) {
    return this.db.client.message.findMany({
      where: { chatId, chat: { members: { some: { profileId: actor.profileId } } } },
      include: sender,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...pageArgs(q),
    });
  }
  byClientId(actor: Actor, chatId: string, clientId: string) {
    return this.db.client.message.findFirst({
      where: { chatId, senderId: actor.profileId, clientId },
      include: sender,
    });
  }
  async markRead(actor: Actor, chatId: string) {
    const { count } = await this.db.client.chatMember.updateMany({
      where: { chatId, profileId: actor.profileId },
      data: { lastReadAt: new Date() },
    });
    return count === 1;
  }

  // Writes below are called by services that have already resolved the chat through membership or a booking.
  addMessage(data: {
    chatId: string;
    senderId: string | null;
    senderAlias: string;
    kind: MessageKind;
    body: string;
    bodyOriginal?: string;
    wasMasked?: boolean;
    fileIds?: string[];
    clientId?: string;
    alerts?: AlertKind[];
  }) {
    const { alerts, ...message } = data;
    return this.db.client.message.create({
      data: { ...message, ...(alerts?.length && { alerts: { create: alerts.map((kind) => ({ kind })) } }) },
      include: sender,
    });
  }
  create(bookingId: string, members: { profileId: string; alias: string }[]) {
    return this.db.client.chat.create({ data: { bookingId, members: { create: members } } });
  }
  byBooking(bookingId: string) {
    return this.db.client.chat.findUnique({ where: { bookingId }, include: { members: { include: member } } });
  }
  async swapMember(chatId: string, remove: string | null, add: { profileId: string; alias: string }) {
    if (remove) await this.db.client.chatMember.deleteMany({ where: { chatId, profileId: remove } });
    await this.db.client.chatMember.upsert({
      where: { chatId_profileId: { chatId, profileId: add.profileId } },
      create: { chatId, ...add },
      update: {},
    });
  }

  adminAlerts(_actor: AdminActor, resolved: boolean) {
    return this.db.client.chatAlert.findMany({
      where: { resolvedAt: resolved ? { not: null } : null },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { message: { include: { ...sender, chat: { select: { booking: { select: { reference: true } } } } } } },
    });
  }
  async adminResolveAlert(_actor: AdminActor, id: string) {
    await this.db.client.chatAlert.updateMany({ where: { id, resolvedAt: null }, data: { resolvedAt: new Date() } });
    return this.db.client.chatAlert.findUnique({ where: { id }, select: { id: true } });
  }
}

export type ChatRow = NonNullable<Awaited<ReturnType<ChatRepository['findForMember']>>>;
export type MessageRow = Awaited<ReturnType<ChatRepository['messages']>>[number];
