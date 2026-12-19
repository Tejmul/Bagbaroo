import { Injectable } from '@nestjs/common';
import type { Actor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { PageQuery } from '../../common/pagination/pagination.dto.js';
import { pageArgs } from '../../common/pagination/pagination.js';

@Injectable()
export class NotificationsRepository {
  constructor(private readonly db: Db) {}

  create(profileId: string, type: string, payload: object) {
    return this.db.client.notification.create({ data: { profileId, type, payload: payload } });
  }

  /** Where a system notification goes. Never exposed through an endpoint. */
  contact(profileId: string) {
    return this.db.client.profile.findUnique({
      where: { id: profileId },
      select: { phone: true, email: true, role: true },
    });
  }
  async vendorProfileIds(vendorIds: string[]) {
    return (
      await this.db.client.vendor.findMany({ where: { id: { in: vendorIds } }, select: { profileId: true } })
    ).map((v) => v.profileId);
  }
  async adminProfileId() {
    return (await this.db.client.profile.findFirst({ where: { role: 'admin' }, select: { id: true } }))?.id ?? null;
  }

  /** One unread notice per chat is enough; a busy chat must not fill the list. */
  async hasUnreadForChat(profileId: string, chatId: string) {
    const row = await this.db.client.notification.findFirst({
      where: { profileId, readAt: null, type: 'chat.message', payload: { path: ['target', 'id'], equals: chatId } },
      select: { id: true },
    });
    return Boolean(row);
  }
  async readForChat(actor: Actor, chatId: string) {
    await this.db.client.notification.updateMany({
      where: {
        profileId: actor.profileId,
        readAt: null,
        type: 'chat.message',
        payload: { path: ['target', 'id'], equals: chatId },
      },
      data: { readAt: new Date() },
    });
  }

  listFor(actor: Actor, q: PageQuery) {
    return this.db.client.notification.findMany({
      where: { profileId: actor.profileId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...pageArgs(q),
    });
  }
  unreadFor(actor: Actor) {
    return this.db.client.notification.count({ where: { profileId: actor.profileId, readAt: null } });
  }
  async markRead(actor: Actor, ids?: string[]) {
    await this.db.client.notification.updateMany({
      where: { profileId: actor.profileId, readAt: null, ...(ids && { id: { in: ids } }) },
      data: { readAt: new Date() },
    });
  }
}
