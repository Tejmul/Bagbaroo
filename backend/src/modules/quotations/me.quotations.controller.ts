import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import type { UserActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, UrlDto } from '../../common/dto/common.dto.js';
import { AcceptQuotationDto, DeclineQuotationDto, RequestChangesDto, UserQuotationDto } from './quotations.dto.js';
import { QuotationsService } from './quotations.service.js';

@Controller('me/trip-requests/:id/quotation')
@Roles('user')
export class MeQuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get()
  get(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<UserQuotationDto> {
    return this.quotations.forUser(actor, id);
  }
  @Get('pdf')
  async pdf(@CurrentActor() actor: UserActor, @Param() { id }: IdParam): Promise<UrlDto> {
    return { url: await this.quotations.pdfForUser(actor, id) };
  }
  @Post('accept')
  @HttpCode(204)
  accept(@CurrentActor() actor: UserActor, @Param() { id }: IdParam, @Body() body: AcceptQuotationDto): Promise<void> {
    return this.quotations.accept(actor, id, body.version);
  }
  @Post('request-changes')
  @HttpCode(204)
  requestChanges(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: RequestChangesDto,
  ): Promise<void> {
    return this.quotations.requestChanges(actor, id, body.version, body.note);
  }
  @Post('decline')
  @HttpCode(204)
  decline(
    @CurrentActor() actor: UserActor,
    @Param() { id }: IdParam,
    @Body() body: DeclineQuotationDto,
  ): Promise<void> {
    return this.quotations.decline(actor, id, body.version, body.reason);
  }
}
