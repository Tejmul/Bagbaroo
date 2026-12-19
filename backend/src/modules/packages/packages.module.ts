import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { DestinationsModule } from '../destinations/destinations.module.js';
import { FilesModule } from '../files/files.module.js';
import { AdminPackagesController } from './admin.packages.controller.js';
import { PackagesRepository } from './packages.repository.js';
import { PackagesService } from './packages.service.js';

@Module({
  imports: [AuditModule, DestinationsModule, FilesModule],
  controllers: [AdminPackagesController],
  providers: [PackagesRepository, PackagesService],
  exports: [PackagesRepository, PackagesService],
})
export class PackagesModule {}
