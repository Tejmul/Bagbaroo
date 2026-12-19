import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminUsersController } from './admin.users.controller.js';
import { MeProfileController } from './me.profile.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [AuditModule, AuthModule],
  controllers: [MeProfileController, AdminUsersController],
  providers: [UsersRepository, UsersService],
})
export class UsersModule {}
