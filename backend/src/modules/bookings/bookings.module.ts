import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { ChatModule } from '../chat/chat.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminBookingsController } from './admin.bookings.controller.js';
import { BookingsRepository } from './bookings.repository.js';
import { BookingsService } from './bookings.service.js';
import { MeBookingsController } from './me.bookings.controller.js';
import { VendorBookingsController } from './vendor.bookings.controller.js';

@Module({
  imports: [AuditModule, ChatModule, NotificationsModule],
  controllers: [MeBookingsController, VendorBookingsController, AdminBookingsController],
  providers: [BookingsRepository, BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
