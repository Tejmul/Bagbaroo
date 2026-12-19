import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, UrlDto } from '../../common/dto/common.dto.js';
import {
  AdminFinalQuotationDto,
  AdminVendorQuotationListDto,
  CreateFinalQuotationDto,
  QuotationTemplateDto,
  SendFinalQuotationDto,
  UpdateFinalQuotationDto,
  UpdateQuotationTemplateDto,
} from './quotations.dto.js';
import { QuotationsService } from './quotations.service.js';

@Controller('admin')
@Roles('admin')
export class AdminQuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get('trip-requests/:id/vendor-quotations')
  async compare(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminVendorQuotationListDto> {
    return { items: await this.quotations.vendorQuotations(actor, id) };
  }
  @Post('trip-requests/:id/final-quotation')
  create(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: CreateFinalQuotationDto,
  ): Promise<AdminFinalQuotationDto> {
    return this.quotations.createFinal(actor, id, body.sourceVendorQuotationId);
  }
  @Get('trip-requests/:id/final-quotation')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminFinalQuotationDto> {
    return this.quotations.final(actor, id);
  }
  @Put('trip-requests/:id/final-quotation')
  save(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: UpdateFinalQuotationDto,
  ): Promise<AdminFinalQuotationDto> {
    return this.quotations.saveFinal(actor, id, body);
  }
  @Post('trip-requests/:id/final-quotation/preview-pdf')
  @HttpCode(200)
  async preview(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<UrlDto> {
    return { url: await this.quotations.previewFinal(actor, id) };
  }
  @Post('trip-requests/:id/final-quotation/send')
  @HttpCode(200)
  send(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: SendFinalQuotationDto,
  ): Promise<AdminFinalQuotationDto> {
    return this.quotations.sendFinal(actor, id, body.confirmVendorIdentifiers === true);
  }
  @Post('trip-requests/:id/final-quotation/revise')
  revise(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminFinalQuotationDto> {
    return this.quotations.revise(actor, id);
  }

  @Get('quotation-template')
  template(): Promise<QuotationTemplateDto> {
    return this.quotations.template();
  }
  @Put('quotation-template')
  updateTemplate(
    @CurrentActor() actor: AdminActor,
    @Body() body: UpdateQuotationTemplateDto,
  ): Promise<QuotationTemplateDto> {
    return this.quotations.updateTemplate(actor, body);
  }
  @Post('quotation-template/preview-pdf')
  @HttpCode(200)
  async previewTemplate(@CurrentActor() actor: AdminActor): Promise<UrlDto> {
    return { url: await this.quotations.previewTemplate(actor) };
  }
}
