import { Injectable } from '@nestjs/common';
import type { Actor } from '../../common/auth/actor.js';
import type { PageQuery } from '../../common/pagination/pagination.dto.js';
import { toPage } from '../../common/pagination/pagination.js';
import type {
  NotificationDto,
  NotificationListDto,
  NotificationTargetDto,
  ReadNotificationsDto,
} from './notifications.dto.js';
import { NotificationsRepository } from './notifications.repository.js';

export interface NotificationPayload {
  title: string;
  body: string;
  target: NotificationTargetDto | null;
}

export function toNotificationDto(row: {
  id: string;
  type: string;
  payload: unknown;
  readAt: Date | null;
  createdAt: Date;
}): NotificationDto {
  const { title, body, target } = row.payload as NotificationPayload;
  return { id: row.id, type: row.type, title, body, target, readAt: row.readAt, createdAt: row.createdAt };
}

@Injectable()
export class NotificationsService {
  constructor(private readonly repo: NotificationsRepository) {}

  async list(actor: Actor, q: PageQuery): Promise<NotificationListDto> {
    const [rows, unread] = await Promise.all([this.repo.listFor(actor, q), this.repo.unreadFor(actor)]);
    return { ...toPage(rows, q, toNotificationDto), unread };
  }

  async read(actor: Actor, body: ReadNotificationsDto) {
    if (body.all) await this.repo.markRead(actor);
    else if (body.ids?.length) await this.repo.markRead(actor, body.ids);
  }
}
