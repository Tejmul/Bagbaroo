import { Controller, Get } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { TodayDto } from './today.dto.js';
import { TodayService } from './today.service.js';

@Controller('admin/today')
@Roles('admin')
export class AdminTodayController {
  constructor(private readonly today: TodayService) {}

  @Get()
  get(@CurrentActor() actor: AdminActor): Promise<TodayDto> {
    return this.today.get(actor);
  }
}
