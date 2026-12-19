import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, ReasonDto } from '../../common/dto/common.dto.js';
import {
  AdminRequestsQuery,
  AdminTripRequestDto,
  AdminTripRequestListDto,
  AskNewDateDto,
  DeadlineDto,
  RequestVendorParam,
  VendorIdsDto,
} from './trip-requests.dto.js';
import { TripRequestsService } from './trip-requests.service.js';

@Controller('admin/trip-requests')
@Roles('admin')
export class AdminTripRequestsController {
  constructor(private readonly trips: TripRequestsService) {}

  @Get()
  list(@CurrentActor() actor: AdminActor, @Query() query: AdminRequestsQuery): Promise<AdminTripRequestListDto> {
    return this.trips.adminList(actor, query);
  }
  @Get(':id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminTripRequestDto> {
    return this.trips.adminGet(actor, id);
  }
  @Post(':id/release')
  @HttpCode(200)
  release(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminTripRequestDto> {
    return this.trips.release(actor, id);
  }
  @Post(':id/vendors')
  @HttpCode(200)
  addVendors(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: VendorIdsDto,
  ): Promise<AdminTripRequestDto> {
    return this.trips.addVendors(actor, id, body.vendorIds);
  }
  @Delete(':id/vendors/:vendorId')
  withdraw(
    @CurrentActor() actor: AdminActor,
    @Param() { id, vendorId }: RequestVendorParam,
  ): Promise<AdminTripRequestDto> {
    return this.trips.withdrawVendor(actor, id, vendorId);
  }
  @Patch(':id/deadline')
  deadline(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: DeadlineDto,
  ): Promise<AdminTripRequestDto> {
    return this.trips.setDeadline(actor, id, body.respondBy);
  }
  @Post(':id/date-change')
  @HttpCode(200)
  askNewDate(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: AskNewDateDto,
  ): Promise<AdminTripRequestDto> {
    return this.trips.askNewDate(actor, id, body);
  }
  @Post(':id/close')
  @HttpCode(200)
  close(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: ReasonDto,
  ): Promise<AdminTripRequestDto> {
    return this.trips.close(actor, id, body.reason);
  }
}
