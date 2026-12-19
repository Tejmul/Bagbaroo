import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import {
  AdminDestinationDto,
  AdminDestinationListDto,
  BlockedDatesDto,
  CalendarDto,
  CreateDestinationDto,
  MonthQuery,
  UpdateDestinationDto,
} from './destinations.dto.js';
import { DestinationsService } from './destinations.service.js';

@Controller('admin/destinations')
@Roles('admin')
export class AdminDestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  @Get()
  async list(@CurrentActor() actor: AdminActor): Promise<AdminDestinationListDto> {
    return { items: await this.destinations.adminList(actor) };
  }
  @Post()
  create(@CurrentActor() actor: AdminActor, @Body() body: CreateDestinationDto): Promise<AdminDestinationDto> {
    return this.destinations.adminCreate(actor, body);
  }
  @Get(':id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminDestinationDto> {
    return this.destinations.adminGet(actor, id);
  }
  @Patch(':id')
  update(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: UpdateDestinationDto,
  ): Promise<AdminDestinationDto> {
    return this.destinations.adminUpdate(actor, id, body);
  }
  @Get(':id/calendar')
  calendar(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Query() { month }: MonthQuery,
  ): Promise<CalendarDto> {
    return this.destinations.calendar(actor, id, month);
  }
  @Put(':id/blocked-dates')
  @HttpCode(204)
  async setBlocked(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: BlockedDatesDto,
  ): Promise<void> {
    await this.destinations.setBlocked(actor, id, body);
  }
}
