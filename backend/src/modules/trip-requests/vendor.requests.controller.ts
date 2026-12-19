import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { VendorActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { DeclineRequestDto, VendorRequestDto, VendorRequestListDto, VendorRequestsQuery } from './trip-requests.dto.js';
import { TripRequestsService } from './trip-requests.service.js';

@Controller('vendor/requests')
@Roles('vendor')
export class VendorRequestsController {
  constructor(private readonly trips: TripRequestsService) {}

  @Get()
  async list(@CurrentActor() actor: VendorActor, @Query() { tab }: VendorRequestsQuery): Promise<VendorRequestListDto> {
    return { items: await this.trips.listForVendor(actor, tab) };
  }
  @Get(':id')
  get(@CurrentActor() actor: VendorActor, @Param() { id }: IdParam): Promise<VendorRequestDto> {
    return this.trips.getForVendor(actor, id);
  }
  @Post(':id/decline')
  @HttpCode(200)
  decline(
    @CurrentActor() actor: VendorActor,
    @Param() { id }: IdParam,
    @Body() body: DeclineRequestDto,
  ): Promise<VendorRequestDto> {
    return this.trips.declineForVendor(actor, id, body.reason);
  }
}
