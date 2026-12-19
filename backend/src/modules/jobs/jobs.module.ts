import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { FilesModule } from '../files/files.module.js';
import { QuotationsModule } from '../quotations/quotations.module.js';
import { TripRequestsModule } from '../trip-requests/trip-requests.module.js';
import { JobsService } from './jobs.service.js';

@Module({
  imports: [AuthModule, BookingsModule, FilesModule, QuotationsModule, TripRequestsModule],
  providers: [JobsService],
})
export class JobsModule {}
