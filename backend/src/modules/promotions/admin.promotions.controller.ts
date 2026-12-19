import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AdminPromotionDto, AdminPromotionListDto, CreatePromotionDto, UpdatePromotionDto } from './promotions.dto.js';
import { PromotionsService } from './promotions.service.js';

@Controller('admin/promotions')
@Roles('admin')
export class AdminPromotionsController {
  constructor(private readonly promotions: PromotionsService) {}

  @Get()
  async list(@CurrentActor() actor: AdminActor): Promise<AdminPromotionListDto> {
    return { items: await this.promotions.list(actor) };
  }
  @Post()
  create(@CurrentActor() actor: AdminActor, @Body() body: CreatePromotionDto): Promise<AdminPromotionDto> {
    return this.promotions.create(actor, body);
  }
  @Patch(':id')
  update(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: UpdatePromotionDto,
  ): Promise<AdminPromotionDto> {
    return this.promotions.update(actor, id, body);
  }
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.promotions.remove(actor, id);
  }
}
