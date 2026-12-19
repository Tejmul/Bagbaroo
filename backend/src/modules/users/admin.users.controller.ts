import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AdminUserDto, AdminUserListDto, SearchQuery } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('admin/users')
@Roles('admin')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@CurrentActor() actor: AdminActor, @Query() query: SearchQuery): Promise<AdminUserListDto> {
    return this.users.list(actor, query);
  }
  @Get(':id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminUserDto> {
    return this.users.get(actor, id);
  }
  @Post(':id/block')
  @HttpCode(204)
  async block(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.users.block(actor, id);
  }
  @Post(':id/unblock')
  @HttpCode(204)
  async unblock(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.users.unblock(actor, id);
  }
}
