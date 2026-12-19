import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module.js';
import { ChatModule } from '../chat/chat.module.js';
import { TripRequestsDataModule } from '../trip-requests/trip-requests-data.module.js';
import { AdminTodayController } from './admin.today.controller.js';
import { TodayService } from './today.service.js';

@Module({
  imports: [BookingsModule, ChatModule, TripRequestsDataModule],
  controllers: [AdminTodayController],
  providers: [TodayService],
})
export class TodayModule {}
