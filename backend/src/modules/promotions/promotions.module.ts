import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { DestinationsModule } from '../destinations/destinations.module.js';
import { FilesModule } from '../files/files.module.js';
import { PackagesModule } from '../packages/packages.module.js';
import { AdminPromotionsController } from './admin.promotions.controller.js';
import { PromotionsRepository } from './promotions.repository.js';
import { PromotionsService } from './promotions.service.js';
import { PublicCatalogueController } from './public.catalogue.controller.js';

@Module({
  imports: [AuditModule, DestinationsModule, FilesModule, PackagesModule],
  controllers: [AdminPromotionsController, PublicCatalogueController],
  providers: [PromotionsRepository, PromotionsService],
})
export class PromotionsModule {}
