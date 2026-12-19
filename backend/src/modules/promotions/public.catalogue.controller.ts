import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { AvailabilityDto, MonthQuery, PublicDestinationListDto, ScopeQuery } from '../destinations/destinations.dto.js';
import { DestinationsService } from '../destinations/destinations.service.js';
import {
  DestinationPageDto,
  PublicPackageDto,
  PublicPackageListDto,
  PublicPackagesQuery,
  SlugParam,
} from '../packages/packages.dto.js';
import { PackagesService } from '../packages/packages.service.js';
import { HomeDto } from './promotions.dto.js';
import { PromotionsService } from './promotions.service.js';

@Controller('public')
@Public()
export class PublicCatalogueController {
  constructor(
    private readonly promotions: PromotionsService,
    private readonly packages: PackagesService,
    private readonly destinations: DestinationsService,
  ) {}

  @Get('home')
  home(): Promise<HomeDto> {
    return this.promotions.home();
  }
  @Get('destinations')
  async listDestinations(@Query() { scope }: ScopeQuery): Promise<PublicDestinationListDto> {
    return { items: await this.destinations.listPublic(scope) };
  }
  @Get('destinations/:id/availability')
  availability(@Param() { id }: IdParam, @Query() { month }: MonthQuery): Promise<AvailabilityDto> {
    return this.destinations.availability(id, month);
  }
  @Get('destinations/:slug')
  async destination(@Param() { slug }: SlugParam): Promise<DestinationPageDto> {
    const destination = await this.destinations.publicBySlug(slug);
    return { destination, packages: await this.packages.listPublic({ destinationId: destination.id }) };
  }
  @Get('packages')
  async listPackages(@Query() query: PublicPackagesQuery): Promise<PublicPackageListDto> {
    return { items: await this.packages.listPublic(query) };
  }
  @Get('packages/:slug')
  getPackage(@Param() { slug }: SlugParam): Promise<PublicPackageDto> {
    return this.packages.publicBySlug(slug);
  }
}
