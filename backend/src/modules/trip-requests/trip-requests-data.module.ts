import { Module } from '@nestjs/common';
import { TripRequestsRepository } from './trip-requests.repository.js';

@Module({
  providers: [TripRequestsRepository],
  exports: [TripRequestsRepository],
})
export class TripRequestsDataModule {}
