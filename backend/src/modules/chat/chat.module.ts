import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { FilesModule } from '../files/files.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminChatAlertsController } from './admin.chat-alerts.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatRepository } from './chat.repository.js';
import { ChatService } from './chat.service.js';
import { ChatsController } from './chats.controller.js';

@Module({
  imports: [AuditModule, FilesModule, NotificationsModule],
  controllers: [ChatsController, AdminChatAlertsController],
  providers: [ChatRepository, ChatService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
