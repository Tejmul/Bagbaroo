import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import type { UserActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import {
  ConfirmDateDto,
  CreateTripRequestDto,
  DateChangeDto,
  PlanOptionsDto,
  SubmitTripRequestDto,
  UpdateTravellersDto,
  UpdateTripRequestDto,
  UserTripRequestDto,
  UserTripRequestListDto,
} from './trip-requests.dto.js';
import { TripRequestsService } from './trip-requests.service.js';

@Controller('me/trip-requests')
@Roles('user')
export class MeTripRequestsController {
  constructor(private readonly trips: TripRequestsService) {}

  @Get()
  async list(@CurrentActor() actor: UserActor): Promise<UserTripRequestListDto> {
    return { items: await this.trips.listForUser(actor) };
  }
  @Post()
  create(@CurrentActor() actor: UserActor, @Body() body: CreateTripRequestDto): Promise<UserTripRequestDto> {
    return this.trips.create(actor, body);
  }
  @Get(':id')
  get(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<UserTripRequestDto> {
    return this.trips.getForUser(actor, id);
  }
  @Patch(':id')
  update(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: UpdateTripRequestDto,
  ): Promise<UserTripRequestDto> {
    return this.trips.update(actor, id, body);
  }
  @Put(':id/travellers')
  travellers(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: UpdateTravellersDto,
  ): Promise<UserTripRequestDto> {
    return this.trips.setTravellers(actor, id, body.travellers);
  }
  @Get(':id/plan-options')
  planOptions(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<PlanOptionsDto> {
    return this.trips.planOptions(actor, id);
  }
  @Post(':id/submit')
  @HttpCode(200)
  submit(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: SubmitTripRequestDto,
  ): Promise<UserTripRequestDto> {
    return this.trips.submit(actor, id, body);
  }
  @Post(':id/cancel')
  @HttpCode(204)
  cancel(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<void> {
    return this.trips.cancel(actor, id);
  }
  @Get(':id/date-change')
  dateChange(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<DateChangeDto> {
    return this.trips.dateChange(actor, id);
  }
  @Post(':id/date-change/confirm')
  @HttpCode(200)
  confirmDate(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: ConfirmDateDto,
  ): Promise<UserTripRequestDto> {
    return this.trips.confirmDate(actor, id, body.departAt);
  }
}
