import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { VendorActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, UrlDto } from '../../common/dto/common.dto.js';
import { UpdateVendorQuotationDto, VendorQuotationDto } from './quotations.dto.js';
import { QuotationsService } from './quotations.service.js';

@Controller('vendor/requests/:id/quotation')
@Roles('vendor')
export class VendorQuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get()
  get(@CurrentActor() actor: VendorActor, @Param() { id }: IdParam): Promise<VendorQuotationDto> {
    return this.quotations.forVendor(actor, id);
  }
  @Put()
  save(
    @CurrentActor() actor: VendorActor,
    @Param() { id }: IdParam,
    @Body() body: UpdateVendorQuotationDto,
  ): Promise<VendorQuotationDto> {
    return this.quotations.saveForVendor(actor, id, body);
  }
  @Post('preview-pdf')
  @HttpCode(200)
  async preview(@CurrentActor() actor: VendorActor, @Param() { id }: IdParam): Promise<UrlDto> {
    return { url: await this.quotations.previewForVendor(actor, id) };
  }
  @Post('send')
  @HttpCode(200)
  send(@CurrentActor() actor: VendorActor, @Param() { id }: IdParam): Promise<VendorQuotationDto> {
    return this.quotations.sendForVendor(actor, id);
  }
}
