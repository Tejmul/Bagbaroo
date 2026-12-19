import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { DestinationsModule } from '../destinations/destinations.module.js';
import { FilesModule } from '../files/files.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PackagesModule } from '../packages/packages.module.js';
import { QuotationsModule } from '../quotations/quotations.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { AdminTripRequestsController } from './admin.trip-requests.controller.js';
import { MeTripRequestsController } from './me.trip-requests.controller.js';
import { TripRequestsDataModule } from './trip-requests-data.module.js';
import { TripRequestsService } from './trip-requests.service.js';
import { VendorRequestsController } from './vendor.requests.controller.js';

@Module({
  imports: [
    AuditModule,
    DestinationsModule,
    FilesModule,
    NotificationsModule,
    PackagesModule,
    QuotationsModule,
    SettingsModule,
    TripRequestsDataModule,
  ],
  controllers: [MeTripRequestsController, VendorRequestsController, AdminTripRequestsController],
  providers: [TripRequestsService],
  exports: [TripRequestsService],
})
export class TripRequestsModule {}
