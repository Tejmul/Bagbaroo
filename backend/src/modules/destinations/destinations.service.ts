import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { freeSlug } from '../../common/crypto/slug.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid } from '../../common/errors/app-error.js';
import { dateIn, fromDbDate, isTimezone } from '../../common/time/time.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { dateState, datesOfMonth, instantIsOpen, type AvailabilityFacts } from './availability.js';
import type {
  AdminDestinationDto,
  AvailabilityDto,
  BlockedDatesDto,
  CalendarDto,
  CreateDestinationDto,
  PublicDestinationDto,
  UpdateDestinationDto,
} from './destinations.dto.js';
import { toAdminDestination, toPublicDestination, type DestinationRow } from './destinations.mapper.js';
import { DestinationsRepository } from './destinations.repository.js';

@Injectable()
export class DestinationsService {
  constructor(
    private readonly repo: DestinationsRepository,
    private readonly files: FilesService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
  ) {}

  async listPublic(scope?: 'domestic' | 'international'): Promise<PublicDestinationDto[]> {
    const rows = await this.repo.listActive(scope);
    const urls = await this.images(rows);
    return rows.map((r) => toPublicDestination(r, urls));
  }
  async publicBySlug(slug: string): Promise<PublicDestinationDto> {
    const row = found(await this.repo.activeBySlug(slug));
    return toPublicDestination(row, await this.images([row]));
  }
  private images(rows: { imageFileId: string | null }[]) {
    return this.files.publicUrls(rows.flatMap((r) => (r.imageFileId ? [r.imageFileId] : [])));
  }

  // ── availability ──────────────────────────────────────────────────

  private async facts(d: Pick<DestinationRow, 'id' | 'timezone' | 'maxTripsPerStartDate'>, from: string, to: string) {
    // One after the other: inside a transaction they share a single connection.
    const settings = await this.settings.get();
    const blockedRows = await this.repo.blockedBetween(d.id, from, to);
    const starts = await this.repo.startsBetween(d.id, from, to);
    const starting = new Map<string, number>();
    for (const at of starts) {
      const date = dateIn(at, d.timezone);
      starting.set(date, (starting.get(date) ?? 0) + 1);
    }
    const reasons = new Map(blockedRows.map((b) => [fromDbDate(b.date), b.reason]));
    const facts: AvailabilityFacts = {
      now: new Date(),
      timezone: d.timezone,
      minimumNoticeHours: settings.minimumNoticeHours,
      maxTripsPerStartDate: d.maxTripsPerStartDate,
      blocked: new Set(reasons.keys()),
      starting,
    };
    return { facts, reasons };
  }

  async availability(id: string, month: string): Promise<AvailabilityDto> {
    const destination = found(await this.repo.activeById(id));
    const dates = datesOfMonth(month);
    const { facts } = await this.facts(destination, dates[0]!, dates.at(-1)!);
    return { timezone: destination.timezone, days: dates.map((date) => ({ date, state: dateState(date, facts) })) };
  }

  /** The check that counts. Run again at submit and at "confirm new date", whatever the calendar showed. */
  async assertOpen(destination: Pick<DestinationRow, 'id' | 'timezone' | 'maxTripsPerStartDate'>, departAt: Date) {
    const date = dateIn(departAt, destination.timezone);
    const { facts } = await this.facts(destination, date, date);
    if (!instantIsOpen(departAt, facts))
      throw conflict('That date is not available. Please choose another one.', 'DATE_UNAVAILABLE', {
        departAt: 'Choose another date.',
      });
  }

  // ── admin ─────────────────────────────────────────────────────────

  async adminList(actor: AdminActor): Promise<AdminDestinationDto[]> {
    const rows = await this.repo.adminList(actor);
    const urls = await this.images(rows);
    return rows.map((r) => toAdminDestination(r, urls));
  }
  async adminGet(actor: AdminActor, id: string): Promise<AdminDestinationDto> {
    const row = found(await this.repo.adminFind(actor, id));
    return toAdminDestination(row, await this.images([row]));
  }

  adminCreate(actor: AdminActor, body: CreateDestinationDto): Promise<AdminDestinationDto> {
    if (!isTimezone(body.timezone)) throw invalid({ timezone: 'Choose a time zone from the list.' });
    return this.tx.run(async () => {
      const slug = await freeSlug(body.name, (s) => this.repo.slugTaken(s));
      const row = await this.repo.adminCreate(actor, { ...body, slug });
      await this.audit.record(actor, 'destination.created', 'destination', row.id, { after: { name: row.name } });
      return toAdminDestination(row, new Map());
    });
  }

  adminUpdate(actor: AdminActor, id: string, body: UpdateDestinationDto): Promise<AdminDestinationDto> {
    if (body.timezone !== undefined && !isTimezone(body.timezone))
      throw invalid({ timezone: 'Choose a time zone from the list.' });
    return this.tx.run(async () => {
      found(await this.repo.adminFind(actor, id));
      if (body.imageFileId) await this.files.attachable(actor, [body.imageFileId], 'catalogue_image', null);
      const row = await this.repo.adminUpdate(actor, id, { ...body });
      await this.audit.record(actor, 'destination.updated', 'destination', id, { after: body });
      return toAdminDestination(row, await this.images([row]));
    });
  }

  async calendar(actor: AdminActor, id: string, month: string): Promise<CalendarDto> {
    const destination = found(await this.repo.adminFind(actor, id));
    const dates = datesOfMonth(month);
    const { facts, reasons } = await this.facts(destination, dates[0]!, dates.at(-1)!);
    return {
      timezone: destination.timezone,
      maxTripsPerStartDate: destination.maxTripsPerStartDate,
      days: dates.map((date) => ({
        date,
        state: dateState(date, facts),
        blocked: facts.blocked.has(date),
        reason: reasons.get(date) ?? '',
        starting: facts.starting.get(date) ?? 0,
      })),
    };
  }

  async setBlocked(actor: AdminActor, id: string, body: BlockedDatesDto) {
    await this.tx.run(async () => {
      found(await this.repo.adminFind(actor, id));
      await this.repo.adminSetBlocked(
        actor,
        id,
        body.block.map((b) => ({ date: b.date, reason: b.reason ?? '' })),
        body.unblock,
      );
      await this.audit.record(actor, 'availability.updated', 'destination', id, {
        after: { block: body.block.map((b) => b.date), unblock: body.unblock },
      });
    });
  }
}
