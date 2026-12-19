import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, ReasonDto } from '../../common/dto/common.dto.js';
import {
  AdminBookingDto,
  AdminBookingListDto,
  AssignVendorDto,
  BookingsQuery,
  CreateItineraryItemDto,
  ItemParam,
  RecordPaymentDto,
  UpdateItineraryItemDto,
} from './bookings.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('admin/bookings')
@Roles('admin')
export class AdminBookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@CurrentActor() actor: AdminActor, @Query() query: BookingsQuery): Promise<AdminBookingListDto> {
    return this.bookings.adminList(actor, query);
  }
  @Get(':id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminBookingDto> {
    return this.bookings.adminGet(actor, id);
  }
  @Post(':id/payments')
  @HttpCode(200)
  recordPayment(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: RecordPaymentDto,
  ): Promise<AdminBookingDto> {
    return this.bookings.recordPayment(actor, id, body);
  }
  @Post(':id/vendor')
  @HttpCode(200)
  assignVendor(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: AssignVendorDto,
  ): Promise<AdminBookingDto> {
    return this.bookings.assignVendor(actor, id, body.vendorId);
  }
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: ReasonDto,
  ): Promise<AdminBookingDto> {
    return this.bookings.cancel(actor, id, body.reason);
  }
  @Post(':id/itinerary-items')
  async addItem(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: CreateItineraryItemDto,
  ): Promise<AdminBookingDto> {
    await this.bookings.addItem(actor, id, body);
    return this.bookings.adminGet(actor, id);
  }
  @Patch(':id/itinerary-items/:itemId')
  async updateItem(
    @CurrentActor() actor: AdminActor,
    @Param() { id, itemId }: ItemParam,
    @Body() body: UpdateItineraryItemDto,
  ): Promise<AdminBookingDto> {
    await this.bookings.updateItem(actor, id, itemId, body);
    return this.bookings.adminGet(actor, id);
  }
  @Delete(':id/itinerary-items/:itemId')
  @HttpCode(204)
  async removeItem(@CurrentActor() actor: AdminActor, @Param() { id, itemId }: ItemParam): Promise<void> {
    await this.bookings.removeItem(actor, id, itemId);
  }
}
