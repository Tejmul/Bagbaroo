import { Body, Controller, Get, Patch } from '@nestjs/common';
import type { UserActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { MeDto, UpdateMeDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('me')
@Roles('user')
export class MeProfileController {
  constructor(private readonly users: UsersService) {}

  @Get()
  get(@CurrentActor() actor: UserActor): Promise<MeDto> {
    return this.users.me(actor);
  }
  @Patch()
  update(@CurrentActor() actor: UserActor, @Body() body: UpdateMeDto): Promise<MeDto> {
    return this.users.updateMe(actor, body.displayName);
  }
}
