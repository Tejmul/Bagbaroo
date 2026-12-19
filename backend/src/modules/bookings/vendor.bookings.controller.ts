import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { VendorActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import {
  CreateItineraryItemDto,
  ItemParam,
  UpdateItineraryItemDto,
  VendorBookingDto,
  VendorBookingListDto,
} from './bookings.dto.js';
import { BookingsService } from './bookings.service.js';

@Controller('vendor/bookings')
@Roles('vendor')
export class VendorBookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  async list(@CurrentActor() actor: VendorActor): Promise<VendorBookingListDto> {
    return { items: await this.bookings.listForVendor(actor) };
  }
  @Get(':id')
  get(@CurrentActor() actor: VendorActor, @Param() { id }: IdParam): Promise<VendorBookingDto> {
    return this.bookings.getForVendor(actor, id);
  }
  @Post(':id/itinerary-items')
  async addItem(
    @CurrentActor() actor: VendorActor,
    @Param() { id }: IdParam,
    @Body() body: CreateItineraryItemDto,
  ): Promise<VendorBookingDto> {
    await this.bookings.addItem(actor, id, body);
    return this.bookings.getForVendor(actor, id);
  }
  @Patch(':id/itinerary-items/:itemId')
  async updateItem(
    @CurrentActor() actor: VendorActor,
    @Param() { id, itemId }: ItemParam,
    @Body() body: UpdateItineraryItemDto,
  ): Promise<VendorBookingDto> {
    await this.bookings.updateItem(actor, id, itemId, body);
    return this.bookings.getForVendor(actor, id);
  }
  @Delete(':id/itinerary-items/:itemId')
  @HttpCode(204)
  async removeItem(@CurrentActor() actor: VendorActor, @Param() { id, itemId }: ItemParam): Promise<void> {
    await this.bookings.removeItem(actor, id, itemId);
  }
}
