import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DAY } from '../../common/time/time.js';
import { loggable } from '../../common/errors/loggable.js';
import { ENV, type Env } from '../../config/env.js';
import { AuthService } from '../auth/auth.service.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { FilesService } from '../files/files.service.js';
import { QuotationsService } from '../quotations/quotations.service.js';
import { TripRequestsService } from '../trip-requests/trip-requests.service.js';

/** ARCHITECTURE.md section 13. Every job may run twice, or on two servers at once, without harm. */
@Injectable()
export class JobsService {
  private readonly logger = new Logger('Jobs');

  constructor(
    private readonly trips: TripRequestsService,
    private readonly quotations: QuotationsService,
    private readonly bookings: BookingsService,
    private readonly files: FilesService,
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Cron('0 */15 * * * *')
  async everyQuarterHour(now = new Date()) {
    await this.run('expire quotations', () => this.quotations.expireOverdue(now));
    await this.run('close unanswered requests', () => this.trips.closeUnanswered(now));
    await this.run('remind vendors', () => this.trips.remindVendors(now));
    await this.run('remind travellers', () => this.quotations.remindExpiring(now));
    await this.run('move bookings', () => this.bookings.moveByClock(now));
  }
  @Cron('0 5 * * * *')
  async everyHour(now = new Date()) {
    await this.run('remove stale files', () => this.files.removeStale(new Date(now.getTime() - DAY)));
    await this.run('remove expired sign-in records', () => this.auth.removeExpired(now));
  }
  @Cron('0 20 3 * * *')
  async everyDay(now = new Date()) {
    await this.run('remove old drafts', () => this.trips.removeOldDrafts(now));
  }

  /** One failing job must not stop the others. */
  private async run(name: string, job: () => Promise<unknown>) {
    if (!this.env.JOBS_ENABLED) return;
    try {
      await job();
    } catch (e) {
      this.logger.error({ msg: `job failed: ${name}`, err: loggable(e) });
    }
  }
}
