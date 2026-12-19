import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { Actor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { PageQuery } from '../../common/pagination/pagination.dto.js';
import { ChatDto, ChatListDto, MessageDto, MessageListDto, SendMessageDto } from './chat.dto.js';
import { ChatService } from './chat.service.js';

@Controller('chats')
@Roles('user', 'vendor', 'admin')
export class ChatsController {
  constructor(private readonly chats: ChatService) {}

  @Get()
  list(@CurrentActor() actor: Actor): Promise<ChatListDto> {
    return this.chats.list(actor);
  }
  @Get(':id')
  get(@CurrentActor() actor: Actor, @Param() { id }: IdParam): Promise<ChatDto> {
    return this.chats.get(actor, id);
  }
  @Get(':id/messages')
  messages(@CurrentActor() actor: Actor, @Param() { id }: IdParam, @Query() query: PageQuery): Promise<MessageListDto> {
    return this.chats.messages(actor, id, query);
  }
  @Post(':id/messages')
  send(@CurrentActor() actor: Actor, @Param() { id }: IdParam, @Body() body: SendMessageDto): Promise<MessageDto> {
    return this.chats.send(actor, id, body);
  }
  @Post(':id/read')
  @HttpCode(204)
  async read(@CurrentActor() actor: Actor, @Param() { id }: IdParam): Promise<void> {
    await this.chats.markRead(actor, id);
  }
}
