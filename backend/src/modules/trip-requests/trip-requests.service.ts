import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor, VendorActor } from '../../common/auth/actor.js';
import { randomCode } from '../../common/crypto/crypto.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid, notFound } from '../../common/errors/app-error.js';
import type { RichDoc } from '../../common/rich-text/rich-text.js';
import { toPage } from '../../common/pagination/pagination.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { DAY, HOUR } from '../../common/time/time.js';
import { AuditService } from '../audit/audit.service.js';
import { DestinationsRepository } from '../destinations/destinations.repository.js';
import { DestinationsService } from '../destinations/destinations.service.js';
import { Notifier, type TripFacts } from '../notifications/notifier.js';
import { fitDays } from '../packages/day-plan.js';
import { toPublicPackage } from '../packages/packages.mapper.js';
import { PackagesRepository, type PackageRow } from '../packages/packages.repository.js';
import { FilesService } from '../files/files.service.js';
import { QuotationsRepository } from '../quotations/quotations.repository.js';
import { QuotationsService } from '../quotations/quotations.service.js';
import { SettingsService } from '../settings/settings.service.js';
import type { TripRequestStatus } from '../../generated/prisma/client.js';
import { basicPrice } from './pricing.js';
import type {
  AdminRequestsQuery,
  AdminTripRequestDto,
  AdminTripRequestListDto,
  AskNewDateDto,
  CreateTripRequestDto,
  DateChangeDto,
  PlanOptionsDto,
  SubmitTripRequestDto,
  TravellerInputDto,
  UpdateTripRequestDto,
  UserTripRequestDto,
  VendorRequestDto,
  VendorRequestsQuery,
} from './trip-requests.dto.js';
import { toAdminRequest, toUserRequest, toVendorRequest } from './trip-requests.mapper.js';
import { TripRequestsRepository, type UserRequestRow } from './trip-requests.repository.js';

const OPEN: TripRequestStatus[] = [
  'pending_admin',
  'open_for_quotes',
  'quotes_received',
  'date_change_requested',
  'quotation_sent',
  'changes_requested',
  'expired',
  'no_quotes',
];
const ADULT_AGE = 12;
const CHILD_AGE = 2;
const MAX_OPEN = 10;
const MAX_PEOPLE = 30;

const facts = (r: {
  id: string;
  reference: string;
  userId: string;
  destination: { name: string } | null;
}): TripFacts => ({
  requestId: r.id,
  reference: r.reference,
  destination: r.destination?.name ?? '',
  userId: r.userId,
});
const changed = () => conflict('This trip has just changed. Please check it again.');

@Injectable()
export class TripRequestsService {
  constructor(
    private readonly repo: TripRequestsRepository,
    private readonly destinations: DestinationsService,
    private readonly destinationRows: DestinationsRepository,
    private readonly packages: PackagesRepository,
    private readonly quotations: QuotationsService,
    private readonly quotationRows: QuotationsRepository,
    private readonly files: FilesService,
    private readonly settings: SettingsService,
    private readonly notifier: Notifier,
    private readonly audit: AuditService,
    private readonly limiter: RateLimiter,
    private readonly tx: Transactions,
  ) {}

  // ── the user: wizard ──────────────────────────────────────────────

  listForUser = async (actor: UserActor): Promise<UserTripRequestDto[]> =>
    (await this.repo.listForUser(actor)).map(toUserRequest);
  getForUser = async (actor: UserActor, id: string): Promise<UserTripRequestDto> =>
    toUserRequest(found(await this.repo.findForUser(actor, id)));

  async create(actor: UserActor, body: CreateTripRequestDto): Promise<UserTripRequestDto> {
    if ((await this.repo.countOpen(actor)) >= MAX_OPEN)
      throw conflict('You already have 10 open trips. Finish or cancel one first.');
    const choice = await this.choice(body.destinationId, body.packageId);
    return toUserRequest(await this.repo.createDraft(actor, { reference: `TR-${randomCode(6)}`, ...choice }));
  }

  /** A destination and package that exist, are on offer, and belong together. */
  private async choice(destinationId?: string, packageId?: string | null) {
    const pack = packageId ? await this.packages.publishedById(packageId) : null;
    if (packageId && !pack) throw invalid({ packageId: 'This package is no longer offered.' });
    if (pack && destinationId && pack.destinationId !== destinationId)
      throw invalid({ packageId: 'This package is for another destination.' });
    if (!pack && destinationId && !(await this.destinationRows.activeById(destinationId)))
      throw invalid({ destinationId: 'This destination is no longer offered.' });
    return { destinationId: pack?.destinationId ?? destinationId, packageId: pack?.id };
  }

  async update(actor: UserActor, id: string, body: UpdateTripRequestDto): Promise<UserTripRequestDto> {
    const r = this.draft(await this.repo.findForUser(actor, id));
    const { destinationId, packageId, departAt, ...rest } = body;
    const data: Parameters<TripRequestsRepository['updateDraft']>[2] = { ...rest };
    if (destinationId !== undefined || packageId !== undefined) {
      const choice = await this.choice(destinationId, packageId);
      const target = choice.destinationId ?? r.destinationId;
      data.destinationId = target;
      // Moving to another destination drops a package that does not go there.
      data.packageId =
        packageId !== undefined ? (choice.packageId ?? null) : r.package?.destinationId === target ? r.packageId : null;
      if (target !== r.destinationId && departAt === undefined) data.departAt = null;
    }
    if (departAt !== undefined) {
      const destination = await this.destinationRows.activeById(
        (data.destinationId as string | undefined) ?? r.destinationId ?? '',
      );
      if (!destination) throw invalid({ departAt: 'Choose a destination first.' });
      data.departAt = new Date(departAt);
      await this.destinations.assertOpen(destination, data.departAt);
    }
    if ((rest.groupType ?? r.groupType) === 'solo')
      Object.assign(data, { adults: 1, children: 0, infants: 0, rooms: 1 });
    if (!(await this.repo.updateDraft(actor, id, data))) throw changed();
    return this.getForUser(actor, id);
  }

  setTravellers(actor: UserActor, id: string, travellers: TravellerInputDto[]): Promise<UserTripRequestDto> {
    const fields: Record<string, string> = {};
    travellers.forEach((t, i) => {
      if (t.age >= ADULT_AGE && !t.phone) fields[`travellers.${i}.phone`] = 'Enter a phone number.';
      if (t.age < ADULT_AGE && t.phone) fields[`travellers.${i}.phone`] = 'Leave the phone number out for a child.';
    });
    const lead = travellers.findIndex((t) => t.age >= ADULT_AGE);
    if (lead < 0) fields['travellers.0.age'] = 'At least one adult must travel.';
    if (Object.keys(fields).length) throw invalid(fields);
    return this.tx.run(async () => {
      this.draft(await this.repo.findForUser(actor, id));
      await this.repo.replaceTravellers(
        actor,
        id,
        travellers.map((t, position) => ({
          position,
          fullName: t.fullName,
          phone: t.phone ?? null,
          age: t.age,
          gender: t.gender,
          isLead: position === lead,
        })),
      );
      return this.getForUser(actor, id);
    });
  }

  private draft(row: UserRequestRow | null): UserRequestRow {
    const r = found(row);
    if (r.status !== 'draft') throw conflict('This request has already been sent.');
    return r;
  }

  async planOptions(actor: UserActor, id: string): Promise<PlanOptionsDto> {
    const r = this.draft(await this.repo.findForUser(actor, id));
    this.assertTripDetails(r);
    const pack = await this.packageFor(r);
    if (!pack) return { basic: null, specification: true };
    return {
      basic: {
        package: {
          ...toPublicPackage(pack, await this.files.publicUrls(pack.imageFileIds)),
          itinerary: fitDays(pack.itinerary as unknown as RichDoc, r.nights!),
        },
        price: { amount: this.price(pack, r), currency: pack.currency },
      },
      specification: true,
    };
  }
  private packageFor(r: UserRequestRow): Promise<PackageRow | null> {
    return r.packageId ? this.packages.publishedById(r.packageId) : this.packages.mainFor(r.destinationId!);
  }
  private price(pack: PackageRow, r: UserRequestRow) {
    return basicPrice(pack, {
      nights: r.nights!,
      starRating: r.starRating!,
      meals: r.meals,
      adults: r.adults,
      children: r.children,
    });
  }

  private assertTripDetails(r: UserRequestRow) {
    const missing: Record<string, string> = {};
    if (!r.destinationId) missing.destinationId = 'Choose a destination.';
    if (!r.departAt) missing.departAt = 'Choose a date and time.';
    if (!r.departureCity) missing.departureCity = 'Enter the city you leave from.';
    if (!r.nights) missing.nights = 'Choose how many nights.';
    if (!r.starRating) missing.starRating = 'Choose a hotel category.';
    if (!r.groupType) missing.groupType = 'Choose who is travelling.';
    const people = r.adults + r.children + r.infants;
    if (people > MAX_PEOPLE) missing.adults = 'At most 30 people can travel together.';
    if (r.groupType === 'couple' && r.adults < 2) missing.adults = 'A couple is at least two adults.';
    if ((r.groupType === 'family' || r.groupType === 'friends') && people < 2)
      missing.adults = 'A group is at least two people. Choose Solo to travel alone.';
    if (r.rooms > r.adults + r.children) missing.rooms = 'There are more rooms than people.';
    if (Object.keys(missing).length) throw invalid(missing, 'Some trip details are missing.');
  }
  private assertTravellers(r: UserRequestRow) {
    const is = (from: number, to: number) => r.travellers.filter((t) => t.age >= from && t.age < to).length;
    const fits =
      is(ADULT_AGE, 200) === r.adults && is(CHILD_AGE, ADULT_AGE) === r.children && is(0, CHILD_AGE) === r.infants;
    if (!fits) throw invalid({ travellers: 'The travellers do not match the number of adults, children and infants.' });
  }

  submit(actor: UserActor, id: string, body: SubmitTripRequestDto): Promise<UserTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.findForUser(actor, id));
      if (r.status !== 'draft') {
        // A second tap on "Send request" gets the same answer as the first.
        if (r.status !== 'cancelled') return toUserRequest(r);
        throw conflict('This request was cancelled.');
      }
      this.assertTripDetails(r);
      this.assertTravellers(r);
      const destination = await this.destinationRows.activeById(r.destinationId!);
      if (!destination) throw invalid({ destinationId: 'This destination is no longer offered.' });
      await this.destinations.assertOpen(destination, r.departAt!);
      const pack = await this.packageFor(r);
      if (body.planType === 'basic' && !pack)
        throw invalid({ planType: 'The basic plan is not offered for this trip.' });
      const message = body.specificationMessage?.trim() || null;
      if (body.planType === 'specification' && !message)
        throw invalid({ specificationMessage: 'Tell us what you would like.' });
      await this.limiter.hit(
        `submit:${actor.profileId}`,
        { max: 5, seconds: DAY / 1000 },
        'You can send 5 requests a day. Please try again tomorrow.',
      );

      const { holdRequestsForApproval: held, quoteDeadlineHours } = await this.settings.get();
      const vendorIds = held ? [] : await this.repo.vendorsForDestination(r.destinationId!);
      const to = held ? 'pending_admin' : vendorIds.length ? 'open_for_quotes' : 'no_quotes';
      const data = {
        planType: body.planType,
        specificationMessage: message,
        packageId: pack?.id ?? null,
        basicPriceSnapshot: body.planType === 'basic' ? this.price(pack!, r) : null,
        submittedAt: new Date(),
        wizardStep: 11,
      };
      if (!(await this.repo.transition(actor, id, ['draft'], to, data))) throw changed();
      const sent = found(await this.repo.findForUser(actor, id));
      await this.invite(sent, vendorIds, quoteDeadlineHours);
      await this.audit.record(actor, 'request.sent', 'trip_request', id, {
        after: { planType: body.planType, vendors: vendorIds.length },
      });
      await this.notifier.requestSent(facts(sent), vendorIds, held);
      return toUserRequest(sent);
    });
  }

  private async invite(r: Parameters<QuotationsService['prepareDrafts']>[0], vendorIds: string[], hours: number) {
    if (!vendorIds.length) return;
    await this.repo.invite(r.id, vendorIds, new Date(Date.now() + hours * HOUR));
    await this.quotations.prepareDrafts(r, vendorIds);
  }

  // ── the user: after sending ───────────────────────────────────────

  cancel(actor: UserActor, id: string): Promise<void> {
    return this.tx.run(async () => {
      const r = found(await this.repo.findForUser(actor, id));
      if (r.status === 'cancelled') return;
      if (r.status === 'draft') {
        if (!(await this.repo.transition(actor, id, ['draft'], 'cancelled', { deletedAt: new Date() })))
          throw changed();
        return;
      }
      if (!OPEN.includes(r.status)) throw conflict('This trip can no longer be cancelled here. Please message us.');
      if (!(await this.repo.transition(actor, id, OPEN, 'cancelled'))) throw changed();
      await this.wrapUp(r, 'user');
      await this.audit.record(actor, 'request.cancelled', 'trip_request', id, { before: { status: r.status } });
    });
  }
  private async wrapUp(r: Parameters<typeof facts>[0], by: 'user' | 'admin') {
    const vendors = await this.repo.invitedVendors(r.id, { in: ['invited', 'viewed', 'quoted'] });
    await this.repo.settleVendors(r.id, null);
    await this.quotationRows.dropDraftFinals(r.id);
    await this.notifier.requestClosed(facts(r), vendors, by);
  }

  async dateChange(actor: UserActor, id: string): Promise<DateChangeDto> {
    return found((await this.getForUser(actor, id)).dateChange);
  }

  confirmDate(actor: UserActor, id: string, departAt: string): Promise<UserTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.findForUser(actor, id));
      if (r.status !== 'date_change_requested') throw conflict('This trip does not need a new date.');
      const at = new Date(departAt);
      await this.destinations.assertOpen(r.destination!, at);
      const before = r.statusBeforeDate ?? 'open_for_quotes';
      // A quotation made for the old date cannot be accepted any more, so the admin sends a new one.
      const requote = ['quotation_sent', 'changes_requested', 'expired'].includes(before);
      if (
        !(await this.repo.transition(actor, id, ['date_change_requested'], requote ? 'changes_requested' : before, {
          departAt: at,
          statusBeforeDate: null,
        }))
      )
        throw changed();
      if (requote) await this.quotationRows.supersedeSent(id);
      await this.repo.resolveDateChange(actor, id);
      await this.repo.renewDeadline(
        actor,
        id,
        new Date(Date.now() + (await this.settings.get()).quoteDeadlineHours * HOUR),
      );
      await this.audit.record(actor, 'date.confirmed', 'trip_request', id, {
        before: { departAt: r.departAt },
        after: { departAt: at },
      });
      await this.notifier.dateConfirmed(
        facts(r),
        await this.repo.invitedVendors(id, { in: ['invited', 'viewed', 'quoted'] }),
      );
      return this.getForUser(actor, id);
    });
  }

  // ── the vendor ────────────────────────────────────────────────────

  async listForVendor(actor: VendorActor, tab?: VendorRequestsQuery['tab']): Promise<VendorRequestDto[]> {
    const items = (await this.repo.listForVendor(actor)).map((r) => toVendorRequest(r, actor.vendorId));
    return tab ? items.filter((r) => tabOf(r) === tab) : items;
  }
  async getForVendor(actor: VendorActor, id: string): Promise<VendorRequestDto> {
    found(await this.repo.findForVendor(actor, id));
    await this.repo.markViewed(actor, id);
    return toVendorRequest(found(await this.repo.findForVendor(actor, id)), actor.vendorId);
  }
  declineForVendor(actor: VendorActor, id: string, reason?: string): Promise<VendorRequestDto> {
    return this.tx.run(async () => {
      found(await this.repo.findForVendor(actor, id));
      if (!(await this.repo.vendorResponded(actor, id, 'declined', reason)))
        throw conflict('You have already sent a quotation for this trip.');
      await this.audit.record(actor, 'request.vendor_declined', 'trip_request', id, { after: { reason } });
      return this.getForVendor(actor, id);
    });
  }

  // ── the admin ─────────────────────────────────────────────────────

  adminList = async (actor: AdminActor, q: AdminRequestsQuery): Promise<AdminTripRequestListDto> =>
    toPage(await this.repo.adminList(actor, q), q, (r) => toAdminRequest(r));
  async adminGet(actor: AdminActor, id: string): Promise<AdminTripRequestDto> {
    const r = found(await this.repo.adminFind(actor, id));
    return toAdminRequest(r, await this.audit.history(actor, 'trip_request', id));
  }

  release(actor: AdminActor, id: string): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      if (r.status !== 'pending_admin') throw conflict('This request has already been released.');
      const vendorIds = await this.repo.vendorsForDestination(r.destinationId!);
      if (
        !(await this.repo.transition(actor, id, ['pending_admin'], vendorIds.length ? 'open_for_quotes' : 'no_quotes'))
      )
        throw changed();
      await this.invite(r, vendorIds, (await this.settings.get()).quoteDeadlineHours);
      await this.audit.record(actor, 'request.released', 'trip_request', id, { after: { vendors: vendorIds.length } });
      await this.notifier.vendorsInvited(facts(r), vendorIds);
      return this.adminGet(actor, id);
    });
  }

  addVendors(actor: AdminActor, id: string, ids: string[]): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      if (!['open_for_quotes', 'quotes_received', 'no_quotes'].includes(r.status))
        throw conflict('Vendors can only be added while quotations are open.');
      const already = new Set(r.vendors.map((v) => v.vendorId));
      const fresh = [...new Set(ids)].filter((v) => !already.has(v));
      if ((await this.repo.activeVendors(actor, fresh)).length !== fresh.length)
        throw invalid({ vendorIds: 'Choose active vendors only.' });
      if (!fresh.length) return this.adminGet(actor, id);
      if (!(await this.repo.transition(actor, id, [r.status], r.status === 'no_quotes' ? 'open_for_quotes' : r.status)))
        throw changed();
      await this.invite(r, fresh, (await this.settings.get()).quoteDeadlineHours);
      await this.audit.record(actor, 'request.vendors_added', 'trip_request', id, { after: { vendorIds: fresh } });
      await this.notifier.vendorsInvited(facts(r), fresh);
      return this.adminGet(actor, id);
    });
  }
  withdrawVendor(actor: AdminActor, id: string, vendorId: string): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      if (!r.vendors.some((v) => v.vendorId === vendorId)) throw notFound();
      if (!(await this.repo.adminWithdraw(actor, id, vendorId)))
        throw conflict('This vendor has already sent a quotation.');
      await this.quotations.withdrawDrafts(id, vendorId);
      await this.audit.record(actor, 'request.vendor_withdrawn', 'trip_request', id, { after: { vendorId } });
      return this.adminGet(actor, id);
    });
  }
  setDeadline(actor: AdminActor, id: string, respondBy: string): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      const at = new Date(respondBy);
      if (at.getTime() < Date.now() + HOUR / 2 || at.getTime() > Date.now() + 60 * DAY)
        throw invalid({ respondBy: 'Choose a time between 30 minutes and 60 days from now.' });
      if (!['open_for_quotes', 'quotes_received', 'no_quotes'].includes(r.status))
        throw conflict('Quotations are not open for this trip.');
      if (!r.vendors.some((v) => v.status === 'invited' || v.status === 'viewed'))
        throw conflict('No vendor is still working on a quotation. Invite another vendor instead.');
      if (!(await this.repo.transition(actor, id, [r.status], r.status === 'no_quotes' ? 'open_for_quotes' : r.status)))
        throw changed();
      await this.repo.adminSetDeadline(actor, id, at);
      await this.audit.record(actor, 'request.deadline_changed', 'trip_request', id, { after: { respondBy: at } });
      return this.adminGet(actor, id);
    });
  }
  askNewDate(actor: AdminActor, id: string, body: AskNewDateDto): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      if (!OPEN.includes(r.status) || r.status === 'date_change_requested')
        throw conflict('A new date cannot be asked for right now.');
      if (!(await this.repo.transition(actor, id, [r.status], 'date_change_requested', { statusBeforeDate: r.status })))
        throw changed();
      await this.repo.adminAskNewDate(actor, id, body.note, body.proposedDates ?? []);
      await this.audit.record(actor, 'date.change_asked', 'trip_request', id, {
        after: { note: body.note, proposedDates: body.proposedDates ?? [] },
      });
      await this.notifier.newDateNeeded(facts(r));
      return this.adminGet(actor, id);
    });
  }
  close(actor: AdminActor, id: string, reason: string): Promise<AdminTripRequestDto> {
    return this.tx.run(async () => {
      const r = found(await this.repo.adminFind(actor, id));
      if (!OPEN.includes(r.status)) throw conflict('This request is already closed.');
      if (!(await this.repo.transition(actor, id, [r.status], 'cancelled', { closedReason: reason }))) throw changed();
      await this.wrapUp(r, 'admin');
      await this.audit.record(actor, 'request.closed', 'trip_request', id, {
        before: { status: r.status },
        after: { reason },
      });
      return this.adminGet(actor, id);
    });
  }

  // ── background ────────────────────────────────────────────────────

  async closeUnanswered(now: Date) {
    for (const r of await this.repo.openPastDeadline(now))
      await this.tx.run(async () => {
        if (!(await this.repo.transition('system', r.id, ['open_for_quotes'], 'no_quotes'))) return;
        await this.audit.record('system', 'request.no_quotes', 'trip_request', r.id);
        await this.notifier.noQuotations(facts(r));
      });
  }
  async remindVendors(now: Date) {
    for (const v of await this.repo.deadlinesNear(now, new Date(now.getTime() + 3 * HOUR)))
      await this.tx.run(async () => {
        if (await this.repo.markReminded(v.requestId, v.vendorId))
          await this.notifier.vendorDeadlineNear(facts(v.request), v.vendorId);
      });
  }
  removeOldDrafts = (now: Date) => this.tx.run(() => this.repo.removeOldDrafts(new Date(now.getTime() - 30 * DAY)));
}

function tabOf(r: VendorRequestDto): NonNullable<VendorRequestsQuery['tab']> {
  if (r.invitationStatus === 'selected') return 'won';
  if (!r.canQuote && r.invitationStatus !== 'quoted') return 'closed';
  return r.invitationStatus === 'invited' || r.invitationStatus === 'viewed'
    ? 'new'
    : r.invitationStatus === 'quoted'
      ? 'sent'
      : 'closed';
}
