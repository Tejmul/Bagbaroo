import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AdminPasswordDto, AdminSessionListDto, ConfirmAdminDto, NewTotpDto } from './admin.account.dto.js';
import { AuthService } from './auth.service.js';

@Controller('admin/account')
@Roles('admin')
export class AdminAccountController {
  constructor(private readonly auth: AuthService) {}

  @Post('password')
  @HttpCode(204)
  async changePassword(@CurrentActor() actor: AdminActor, @Body() body: AdminPasswordDto): Promise<void> {
    await this.auth.adminChangePassword(actor, body.currentPassword, body.totpCode, body.newPassword);
  }

  @Post('totp/reset')
  @HttpCode(200)
  resetTotp(@CurrentActor() actor: AdminActor, @Body() body: ConfirmAdminDto): Promise<NewTotpDto> {
    return this.auth.adminResetTotp(actor, body.currentPassword, body.totpCode);
  }

  @Get('sessions')
  async sessions(@CurrentActor() actor: AdminActor): Promise<AdminSessionListDto> {
    return { items: await this.auth.adminSessions(actor) };
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async endSession(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.auth.endAdminSession(actor, id);
  }
}
