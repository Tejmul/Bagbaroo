import { Controller, Get, Param } from '@nestjs/common';
import type { UserActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { UserBookingDto, UserBookingListDto } from './bookings.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('me/bookings')
@Roles('user')
export class MeBookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  async list(@CurrentActor() actor: UserActor): Promise<UserBookingListDto> {
    return { items: await this.bookings.listForUser(actor) };
  }
  @Get(':id')
  get(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<UserBookingDto> {
    return this.bookings.getForUser(actor, id);
  }
}
