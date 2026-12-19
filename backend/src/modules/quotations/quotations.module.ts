import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { FilesModule } from '../files/files.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { TripRequestsDataModule } from '../trip-requests/trip-requests-data.module.js';
import { AdminQuotationsController } from './admin.quotations.controller.js';
import { MeQuotationsController } from './me.quotations.controller.js';
import { QuotationsRepository } from './quotations.repository.js';
import { QuotationsService } from './quotations.service.js';
import { VendorQuotationsController } from './vendor.quotations.controller.js';

@Module({
  imports: [AuditModule, BookingsModule, FilesModule, NotificationsModule, SettingsModule, TripRequestsDataModule],
  controllers: [MeQuotationsController, VendorQuotationsController, AdminQuotationsController],
  providers: [QuotationsRepository, QuotationsService],
  exports: [QuotationsRepository, QuotationsService],
})
export class QuotationsModule {}
