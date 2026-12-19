import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { FilesModule } from '../files/files.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { AdminDestinationsController } from './admin.destinations.controller.js';
import { DestinationsRepository } from './destinations.repository.js';
import { DestinationsService } from './destinations.service.js';

@Module({
  imports: [AuditModule, FilesModule, SettingsModule],
  controllers: [AdminDestinationsController],
  providers: [DestinationsRepository, DestinationsService],
  exports: [DestinationsRepository, DestinationsService],
})
export class DestinationsModule {}
