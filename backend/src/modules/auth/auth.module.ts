import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminAccountController } from './admin.account.controller.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [AuthController, AdminAccountController],
  providers: [AuthRepository, AuthService, SessionService],
  exports: [AuthService, SessionService],
})
export class AuthModule {}
