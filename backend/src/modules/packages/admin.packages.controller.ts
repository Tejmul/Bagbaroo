import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AdminPackageDto, AdminPackageListDto, CreatePackageDto, UpdatePackageDto } from './packages.dto.js';
import { PackagesService } from './packages.service.js';

@Controller('admin/packages')
@Roles('admin')
export class AdminPackagesController {
  constructor(private readonly packages: PackagesService) {}

  @Get()
  async list(@CurrentActor() actor: AdminActor): Promise<AdminPackageListDto> {
    return { items: await this.packages.adminList(actor) };
  }
  @Post()
  create(@CurrentActor() actor: AdminActor, @Body() body: CreatePackageDto): Promise<AdminPackageDto> {
    return this.packages.adminCreate(actor, body);
  }
  @Get(':id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminPackageDto> {
    return this.packages.adminGet(actor, id);
  }
  @Patch(':id')
  update(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: UpdatePackageDto,
  ): Promise<AdminPackageDto> {
    return this.packages.adminUpdate(actor, id, body);
  }
  @Post(':id/publish')
  @HttpCode(200)
  publish(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminPackageDto> {
    return this.packages.publish(actor, id);
  }
  @Post(':id/archive')
  @HttpCode(200)
  archive(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminPackageDto> {
    return this.packages.archive(actor, id);
  }
}
