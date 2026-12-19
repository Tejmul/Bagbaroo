import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { Actor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { PageQuery } from '../../common/pagination/pagination.dto.js';
import { NotificationListDto, ReadNotificationsDto } from './notifications.dto.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
@Roles('user', 'vendor', 'admin')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentActor() actor: Actor, @Query() query: PageQuery): Promise<NotificationListDto> {
    return this.notifications.list(actor, query);
  }

  @Post('read')
  @HttpCode(204)
  async read(@CurrentActor() actor: Actor, @Body() body: ReadNotificationsDto): Promise<void> {
    await this.notifications.read(actor, body);
  }
}
