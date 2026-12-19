import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AlertsQuery, ChatAlertListDto } from './chat.dto.js';
import { ChatService } from './chat.service.js';

@Controller('admin/chat-alerts')
@Roles('admin')
export class AdminChatAlertsController {
  constructor(private readonly chats: ChatService) {}

  @Get()
  list(@CurrentActor() actor: AdminActor, @Query() { resolved }: AlertsQuery): Promise<ChatAlertListDto> {
    return this.chats.alerts(actor, resolved === 'true');
  }
  @Post(':id/resolve')
  @HttpCode(204)
  async resolve(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.chats.resolveAlert(actor, id);
  }
}
