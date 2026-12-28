import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor, VendorActor } from '../../common/auth/actor.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid } from '../../common/errors/app-error.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import {
  contentText,
  contentTotal,
  sameOutline,
  type QuotationContent,
  type TemplateSection,
} from '../../common/rich-text/content.js';
import { docFromLines, docFromList, docText, type RichDoc } from '../../common/rich-text/rich-text.js';
import { DAY, HOUR, formatDateTime } from '../../common/time/time.js';
import { PdfRenderer } from '../../integrations/pdf/pdf-renderer.js';
import { AuditService } from '../audit/audit.service.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { FilesService } from '../files/files.service.js';
import { Notifier, type TripFacts } from '../notifications/notifier.js';
import { SettingsService } from '../settings/settings.service.js';
import { TripRequestsRepository } from '../trip-requests/trip-requests.repository.js';
import type { TripRequestStatus } from '../../generated/prisma/client.js';
import { quotationHtml } from './document.js';
import { fitDays } from '../packages/day-plan.js';
import { prefill } from './prefill.js';
import type {
  AdminFinalQuotationDto,
  AdminVendorQuotationDto,
  QuotationTemplateDto,
  UpdateFinalQuotationDto,
  UpdateQuotationTemplateDto,
  UpdateVendorQuotationDto,
  UserQuotationDto,
  VendorQuotationDto,
} from './quotations.dto.js';
import { QuotationsRepository, type FinalRow } from './quotations.repository.js';
import { tripSummary, type SummaryFacts } from './summary.js';
import { findVendorIdentifiers } from './vendor-identifiers.js';

interface PrefillTrip extends SummaryFacts {
  id: string;
  planType: string | null;
  basicPriceSnapshot: number | null;
  package: { itinerary: unknown; inclusions: unknown; exclusions: unknown } | null;
}

/** Where the admin may still write or send a final quotation. */
const QUOTABLE: TripRequestStatus[] = [
  'open_for_quotes',
  'quotes_received',
  'no_quotes',
  'quotation_sent',
  'changes_requested',
  'expired',
];
const PREVIEWS = { max: 20, seconds: 3600 };
const TOO_MANY = 'You have made many previews. Please try again later.';
const money = (amount: number, currency: string) => ({ amount, currency });
const doc = (v: unknown) => v as RichDoc;
const contentOf = (v: unknown) => v as QuotationContent;
const facts = (t: {
  id: string;
  reference: string;
  userId: string;
  destination: { name: string } | null;
}): TripFacts => ({
  requestId: t.id,
  reference: t.reference,
  destination: t.destination?.name ?? '',
  userId: t.userId,
});

@Injectable()
export class QuotationsService {
  constructor(
    private readonly repo: QuotationsRepository,
    private readonly trips: TripRequestsRepository,
    private readonly bookings: BookingsService,
    private readonly files: FilesService,
    private readonly settings: SettingsService,
    private readonly pdf: PdfRenderer,
    private readonly notifier: Notifier,
    private readonly audit: AuditService,
    private readonly limiter: RateLimiter,
    private readonly tx: Transactions,
  ) {}

  // ── the user ──────────────────────────────────────────────────────

  async forUser(actor: UserActor, requestId: string): Promise<UserQuotationDto> {
    const trip = found(await this.trips.findForUser(actor, requestId));
    const q = found(await this.repo.latestForUser(actor, requestId));
    const t = await this.repo.template();
    const status = q.status === 'sent' && q.validUntil! <= new Date() ? 'expired' : q.status;
    return {
      version: q.version,
      status: status as UserQuotationDto['status'],
      header: doc(t.header),
      footer: doc(t.footer),
      summary: tripSummary(trip),
      content: contentOf(q.content),
      total: money(q.total, q.currency),
      terms: doc(q.terms),
      validUntil: q.validUntil!,
      sentAt: q.sentAt!,
    };
  }

  async pdfForUser(actor: UserActor, requestId: string): Promise<string> {
    const trip = found(await this.trips.findForUser(actor, requestId));
    const q = found(await this.repo.latestForUser(actor, requestId));
    return this.files.link(found(q.pdf), `Quotation ${trip.reference} v${q.version}.pdf`);
  }

  accept(actor: UserActor, requestId: string, version: number): Promise<void> {
    return this.tx.run(async () => {
      if (!(await this.repo.decide(actor, requestId, version, 'accepted', { termsAcceptedAt: new Date() })))
        return this.explain(actor, requestId, version, 'accepted');
      await this.move(actor, requestId, 'accepted');
      const trip = found(await this.trips.findForUser(actor, requestId));
      const q = found(await this.repo.latestForUser(actor, requestId));
      const vendorId = q.source?.vendorId ?? null;
      const others = (await this.trips.invitedVendors(requestId, { in: ['invited', 'viewed', 'quoted'] })).filter(
        (v) => v !== vendorId,
      );
      await this.trips.settleVendors(requestId, vendorId);
      await this.repo.dropDraftFinals(requestId);
      const bookingId = await this.bookings.createFromAcceptance(actor, {
        requestId,
        finalQuotationId: q.id,
        vendorId,
        amount: q.total,
        currency: q.currency,
      });
      await this.audit.record(actor, 'quotation.accepted', 'trip_request', requestId, {
        after: { version, total: q.total },
      });
      await this.notifier.accepted(facts(trip), bookingId, vendorId ? [vendorId] : [], others);
    });
  }

  requestChanges(actor: UserActor, requestId: string, version: number, note: string): Promise<void> {
    return this.tx.run(async () => {
      if (!(await this.repo.decide(actor, requestId, version, 'changes_requested', { userNote: note })))
        return this.explain(actor, requestId, version, 'changes_requested');
      await this.move(actor, requestId, 'changes_requested');
      await this.audit.record(actor, 'quotation.changes_requested', 'trip_request', requestId, {
        after: { version, note },
      });
      await this.notifier.changesRequested(facts(found(await this.trips.findForUser(actor, requestId))));
    });
  }

  decline(actor: UserActor, requestId: string, version: number, reason?: string): Promise<void> {
    return this.tx.run(async () => {
      if (!(await this.repo.decide(actor, requestId, version, 'declined', { userNote: reason })))
        return this.explain(actor, requestId, version, 'declined');
      await this.move(actor, requestId, 'declined');
      const vendors = await this.trips.invitedVendors(requestId, { in: ['invited', 'viewed', 'quoted'] });
      await this.trips.settleVendors(requestId, null);
      await this.repo.dropDraftFinals(requestId);
      await this.audit.record(actor, 'quotation.declined', 'trip_request', requestId, { after: { version, reason } });
      await this.notifier.declined(facts(found(await this.trips.findForUser(actor, requestId))), vendors);
    });
  }

  private async move(actor: UserActor, requestId: string, to: TripRequestStatus) {
    if (!(await this.trips.transition(actor, requestId, ['quotation_sent'], to)))
      throw conflict('This trip has just changed. Please check it again.');
  }

  /** The decision changed nothing. Say why; a repeat of the same decision is simply fine. */
  private async explain(actor: UserActor, requestId: string, version: number, wanted: string): Promise<void> {
    const q = found(await this.repo.latestForUser(actor, requestId));
    if (q.version !== version) throw conflict('There is a newer quotation. Please read it first.', 'STALE_VERSION');
    if (q.status === wanted) return;
    if (q.status === 'expired' || (q.status === 'sent' && q.validUntil! <= new Date()))
      throw conflict('This quotation has expired. Message us to get a new one.', 'QUOTATION_EXPIRED');
    throw conflict('This quotation can no longer be changed.');
  }

  // ── the vendor ────────────────────────────────────────────────────

  /** Called when a request goes out: every invited vendor starts from the same filled-in template. */
  async prepareDrafts(trip: PrefillTrip, vendorIds: string[]) {
    if (!vendorIds.length) return;
    const content = await this.startingContent(trip);
    await this.repo.createDrafts(trip.id, vendorIds, content, contentTotal(content));
  }
  withdrawDrafts = (requestId: string, vendorId: string) => this.repo.removeDrafts(requestId, vendorId);

  private async startingContent(trip: PrefillTrip): Promise<QuotationContent> {
    const t = await this.repo.template();
    const p = trip.package;
    const price =
      trip.planType === 'basic' && trip.basicPriceSnapshot !== null
        ? {
            label: `Trip cost, ${trip.nights} ${trip.nights === 1 ? 'night' : 'nights'}`,
            amount: trip.basicPriceSnapshot,
          }
        : null;
    return prefill(
      t.sections as TemplateSection[],
      p && {
        itinerary: fitDays(doc(p.itinerary), trip.nights!),
        inclusions: doc(p.inclusions),
        exclusions: doc(p.exclusions),
      },
      price,
    );
  }

  async forVendor(actor: VendorActor, requestId: string): Promise<VendorQuotationDto> {
    const trip = found(await this.trips.findForVendor(actor, requestId));
    return toVendorQuotation(found(await this.repo.latestForVendor(actor, requestId)), trip);
  }

  private async writable(actor: VendorActor, requestId: string) {
    const trip = found(await this.trips.findForVendor(actor, requestId));
    if (
      !['open_for_quotes', 'quotes_received'].includes(trip.status) ||
      ['selected', 'not_selected'].includes(trip.vendors[0]!.status)
    )
      throw conflict('This request is no longer open for quotations.');
    if (await this.repo.hasDraftFinal(requestId))
      throw conflict('The quotation is being finalised, so it can no longer be changed.');
    return trip;
  }

  saveForVendor(actor: VendorActor, requestId: string, body: UpdateVendorQuotationDto): Promise<VendorQuotationDto> {
    return this.tx.run(async () => {
      await this.writable(actor, requestId);
      const current = found(await this.repo.latestForVendor(actor, requestId));
      const content = contentOf(body.content);
      if (!sameOutline(content, contentOf(current.content)))
        throw invalid({ content: 'The sections of the quotation cannot be changed.' });
      if (body.attachmentFileIds.length)
        await this.files.attachable(actor, body.attachmentFileIds, 'vendor_quotation_attachment', requestId);
      const data = {
        content,
        total: contentTotal(content),
        currency: body.currency,
        notesToAdmin: body.notesToAdmin,
        attachmentFileIds: [...new Set(body.attachmentFileIds)],
      };
      if (current.status === 'submitted') await this.repo.createVersion(actor, requestId, current.version + 1, data);
      else if (!(await this.repo.saveDraft(actor, current.id, data)))
        throw conflict('This quotation has just been sent. Please check it again.');
      return this.forVendor(actor, requestId);
    });
  }

  async previewForVendor(actor: VendorActor, requestId: string): Promise<string> {
    const trip = found(await this.trips.findForVendor(actor, requestId));
    const q = found(await this.repo.latestForVendor(actor, requestId));
    await this.limiter.hit(`preview:${actor.profileId}`, PREVIEWS, TOO_MANY);
    // The vendor sees their own content without the business's header or standard terms.
    return this.preview({
      title: 'Quotation',
      logo: null,
      header: docFromLines(''),
      footer: docFromLines(''),
      summary: tripSummary(trip),
      content: contentOf(q.content),
      total: q.total,
      currency: q.currency,
      terms: docFromLines(''),
      validUntil: null,
      watermark: 'Preview',
    });
  }

  sendForVendor(actor: VendorActor, requestId: string): Promise<VendorQuotationDto> {
    return this.tx.run(async () => {
      await this.writable(actor, requestId);
      const q = found(await this.repo.latestForVendor(actor, requestId));
      if (q.status === 'submitted') return this.forVendor(actor, requestId);
      const content = contentOf(q.content);
      assertPriced(content, q.total);
      if (!content.sections.some((s) => s.kind === 'rich_text' && docText(s.doc).trim()))
        throw invalid({ content: 'Describe the plan before you send it.' });
      if (!(await this.repo.submit(actor, q.id))) throw conflict('This quotation has just been sent.');
      if (!(await this.trips.vendorResponded(actor, requestId, 'quoted')))
        throw conflict('This request is no longer open for quotations.');
      if (!(await this.trips.transition(actor, requestId, ['open_for_quotes', 'quotes_received'], 'quotes_received')))
        throw conflict('This request is no longer open for quotations.');
      await this.audit.record(actor, 'vendor_quotation.sent', 'trip_request', requestId, {
        after: { version: q.version, total: q.total },
      });
      const trip = found(await this.trips.findForVendor(actor, requestId));
      await this.notifier.vendorQuotationSent(facts(trip));
      return this.forVendor(actor, requestId);
    });
  }

  // ── the admin: choosing and finalising ────────────────────────────

  async vendorQuotations(actor: AdminActor, requestId: string): Promise<AdminVendorQuotationDto[]> {
    const trip = found(await this.trips.adminFind(actor, requestId));
    const latest = new Map<string, Awaited<ReturnType<QuotationsRepository['adminSubmitted']>>[number]>();
    for (const q of await this.repo.adminSubmitted(actor, requestId))
      if (!latest.has(q.vendorId)) latest.set(q.vendorId, q);
    return [...latest.values()]
      .sort((a, b) => a.total - b.total)
      .map((q) => ({
        id: q.id,
        vendorId: q.vendorId,
        companyName: q.vendor.companyName,
        ...toVendorQuotation(q, trip),
      }));
  }

  async final(actor: AdminActor, requestId: string): Promise<AdminFinalQuotationDto> {
    const trip = found(await this.trips.adminFind(actor, requestId));
    const q = found(await this.repo.adminLatest(actor, requestId));
    return toAdminFinal(q, trip, await this.repo.template());
  }

  private async quotable(actor: AdminActor, requestId: string) {
    const trip = found(await this.trips.adminFind(actor, requestId));
    if (!QUOTABLE.includes(trip.status)) throw conflict('This trip cannot be quoted right now.');
    return trip;
  }

  createFinal(actor: AdminActor, requestId: string, sourceId?: string): Promise<AdminFinalQuotationDto> {
    return this.tx.run(async () => {
      const trip = await this.quotable(actor, requestId);
      const source = sourceId ? found(await this.repo.adminSubmittedOne(actor, requestId, sourceId)) : null;
      const content = source ? contentOf(source.content) : await this.startingContent(trip);
      const total = contentTotal(content);
      const last = await this.repo.adminLatest(actor, requestId);
      if (last?.status === 'draft')
        await this.repo.adminSaveDraft(actor, requestId, {
          content,
          total,
          sourceVendorQuotationId: source?.id ?? null,
        });
      else {
        const terms = last ? last.terms : (await this.repo.template()).defaultTerms;
        await this.repo.adminCreate(actor, {
          requestId,
          version: (last?.version ?? 0) + 1,
          content,
          total,
          terms,
          sourceVendorQuotationId: source?.id ?? null,
        });
      }
      await this.audit.record(actor, 'final_quotation.started', 'trip_request', requestId, {
        after: { fromVendorQuotation: source?.id ?? null },
      });
      return this.final(actor, requestId);
    });
  }

  revise(actor: AdminActor, requestId: string): Promise<AdminFinalQuotationDto> {
    return this.tx.run(async () => {
      await this.quotable(actor, requestId);
      const last = found(await this.repo.adminLatest(actor, requestId));
      if (last.status !== 'draft') {
        await this.repo.adminCreate(actor, {
          requestId,
          version: last.version + 1,
          content: last.content,
          total: last.total,
          terms: last.terms,
          sourceVendorQuotationId: last.sourceVendorQuotationId,
        });
        await this.audit.record(actor, 'final_quotation.revised', 'trip_request', requestId, {
          after: { version: last.version + 1 },
        });
      }
      return this.final(actor, requestId);
    });
  }

  saveFinal(actor: AdminActor, requestId: string, body: UpdateFinalQuotationDto): Promise<AdminFinalQuotationDto> {
    return this.tx.run(async () => {
      await this.quotable(actor, requestId);
      const content = contentOf(body.content);
      const validUntil = body.validUntil ? new Date(body.validUntil) : null;
      if (validUntil) assertValidity(validUntil);
      if (
        !(await this.repo.adminSaveDraft(actor, requestId, {
          content,
          total: contentTotal(content),
          terms: body.terms,
          validUntil,
        }))
      )
        throw conflict('This quotation has been sent. Make a new version to change it.');
      return this.final(actor, requestId);
    });
  }

  async previewFinal(actor: AdminActor, requestId: string): Promise<string> {
    const trip = found(await this.trips.adminFind(actor, requestId));
    const q = found(await this.repo.adminLatest(actor, requestId));
    await this.limiter.hit(`preview:${actor.profileId}`, PREVIEWS, TOO_MANY);
    return this.preview({
      ...(await this.letterhead()),
      ...this.body(q, trip),
      validUntil: q.validUntil && formatDateTime(q.validUntil, 'Asia/Kolkata'),
      watermark: 'Preview',
    });
  }

  /** The PDF takes seconds, so it is made first; the short transaction then sends exactly that version or nothing. */
  async sendFinal(actor: AdminActor, requestId: string, confirmed: boolean): Promise<AdminFinalQuotationDto> {
    const trip = await this.quotable(actor, requestId);
    const q = found(await this.repo.adminLatest(actor, requestId));
    if (q.status !== 'draft') throw conflict('This quotation has already been sent.');
    const content = contentOf(q.content);
    assertPriced(content, q.total);
    const validUntil = q.validUntil ?? new Date(Date.now() + (await this.settings.get()).quotationValidityHours * HOUR);
    assertValidity(validUntil);
    const vendors = (await this.repo.adminVendorIdentifiers(actor, requestId)).map((v) => ({
      ...v,
      email: v.profile.email ?? '',
    }));
    const hits = findVendorIdentifiers(`${contentText(content)}\n${docText(doc(q.terms))}`, vendors);
    if (hits.length && !confirmed)
      throw conflict('This quotation seems to contain vendor details.', 'VENDOR_DETAILS_FOUND', {
        found: hits.join(', '),
      });

    const pdf = await this.pdf.render(
      await quotationHtml({
        ...(await this.letterhead()),
        ...this.body(q, trip),
        validUntil: formatDateTime(validUntil, 'Asia/Kolkata'),
      }),
    );
    return this.tx.run(async () => {
      const file = await this.files.store(pdf, 'application/pdf', 'quotation_pdf', requestId);
      if (!(await this.repo.adminSend(actor, q, { validUntil, pdfFileId: file.id })))
        throw conflict('This quotation has just changed. Please check it and send it again.');
      if (!(await this.trips.transition(actor, requestId, QUOTABLE, 'quotation_sent')))
        throw conflict('This trip has just changed. Please check it again.');
      await this.audit.record(actor, 'final_quotation.sent', 'trip_request', requestId, {
        after: { version: q.version, total: q.total, ...(hits.length && { confirmedVendorDetails: hits }) },
      });
      await this.notifier.quotationSent(facts(trip));
      return this.final(actor, requestId);
    });
  }

  private body(q: FinalRow, trip: SummaryFacts) {
    return {
      title: `Your trip to ${trip.destination?.name ?? ''}`,
      summary: tripSummary(trip),
      content: contentOf(q.content),
      total: q.total,
      currency: q.currency,
      terms: doc(q.terms),
    };
  }
  private async letterhead() {
    const t = await this.repo.template();
    return {
      header: doc(t.header),
      footer: doc(t.footer),
      logo: t.logoFileId ? await this.files.bytes(t.logoFileId) : null,
    };
  }
  private async preview(q: Parameters<typeof quotationHtml>[0]): Promise<string> {
    return this.files.preview(await this.pdf.render(await quotationHtml(q)), 'application/pdf');
  }

  // ── the admin: the master template ────────────────────────────────

  async template(): Promise<QuotationTemplateDto> {
    const t = await this.repo.template();
    return {
      logoFileId: t.logoFileId,
      header: doc(t.header),
      footer: doc(t.footer),
      sections: t.sections as TemplateSection[],
      defaultTerms: doc(t.defaultTerms),
    };
  }
  updateTemplate(actor: AdminActor, body: UpdateQuotationTemplateDto): Promise<QuotationTemplateDto> {
    return this.tx.run(async () => {
      const before = await this.repo.template();
      if (body.logoFileId && body.logoFileId !== before.logoFileId)
        await this.files.attachable(actor, [body.logoFileId], 'template_logo', null);
      await this.repo.adminUpdateTemplate(actor, body);
      await this.audit.record(actor, 'quotation_template.updated', 'settings', null, {
        after: { sections: body.sections.map((s) => s.title) },
      });
      return this.template();
    });
  }
  async previewTemplate(actor: AdminActor): Promise<string> {
    await this.limiter.hit(`preview:${actor.profileId}`, PREVIEWS, TOO_MANY);
    const t = await this.repo.template();
    const plan = {
      itinerary: docFromLines('Day 1: Arrive and settle in.', 'Day 2: A full day of sightseeing.'),
      inclusions: docFromList('Hotel stay', 'Breakfast'),
      exclusions: docFromList('Flights'),
    };
    const content = prefill(t.sections as TemplateSection[], plan, { label: 'Trip cost, 5 nights', amount: 8_500_000 });
    const summary = tripSummary({
      reference: 'TR-SAMPLE',
      destination: { name: 'Sample destination', country: 'India', timezone: 'Asia/Kolkata' },
      departAt: new Date(Date.now() + 30 * DAY),
      departureCity: 'Mumbai',
      nights: 5,
      starRating: 4,
      meals: ['breakfast'],
      groupType: 'family',
      adults: 2,
      children: 1,
      infants: 0,
      rooms: 1,
    });
    return this.preview({
      ...(await this.letterhead()),
      title: 'Your trip',
      summary,
      content,
      total: contentTotal(content),
      currency: 'INR',
      terms: doc(t.defaultTerms),
      validUntil: formatDateTime(new Date(Date.now() + 2 * DAY), 'Asia/Kolkata'),
      watermark: 'Sample',
    });
  }

  // ── background ────────────────────────────────────────────────────

  async expireOverdue(now: Date) {
    for (const q of await this.repo.sentPastValidity(now))
      await this.tx.run(async () => {
        if (!(await this.repo.expire(q.id))) return;
        if (!(await this.trips.transition('system', q.requestId, ['quotation_sent'], 'expired'))) return;
        await this.audit.record('system', 'quotation.expired', 'trip_request', q.requestId, {
          after: { version: q.version },
        });
        await this.notifier.quotationExpired(facts(q.request));
      });
  }
  async remindExpiring(now: Date) {
    for (const q of await this.repo.expiringSoon(now, new Date(now.getTime() + 6 * HOUR)))
      await this.tx.run(async () => {
        if (await this.repo.markReminded(q.id)) await this.notifier.quotationExpiring(facts(q.request));
      });
  }
}

function assertPriced(content: QuotationContent, total: number) {
  if (total <= 0) throw invalid({ content: 'Enter the cost before you send it.' });
  if (contentTotal(content) !== total) throw conflict('This quotation has just changed. Please check it again.');
}
function assertValidity(at: Date) {
  const ahead = at.getTime() - Date.now();
  if (ahead < HOUR) throw invalid({ validUntil: 'Choose a time at least one hour from now.' });
  if (ahead > 90 * DAY) throw invalid({ validUntil: 'Choose a date within 90 days.' });
}

type VendorQuotationRow = NonNullable<Awaited<ReturnType<QuotationsRepository['latestForVendor']>>>;
const toVendorQuotation = (q: VendorQuotationRow, trip: SummaryFacts): VendorQuotationDto => ({
  version: q.version,
  status: q.status,
  summary: tripSummary(trip),
  content: contentOf(q.content),
  total: money(q.total, q.currency),
  notesToAdmin: q.notesToAdmin,
  attachmentFileIds: q.attachmentFileIds,
  submittedAt: q.submittedAt,
});
const toAdminFinal = (
  q: FinalRow,
  trip: SummaryFacts,
  t: { header: unknown; footer: unknown },
): AdminFinalQuotationDto => ({
  version: q.version,
  status: q.status,
  header: doc(t.header),
  footer: doc(t.footer),
  summary: tripSummary(trip),
  content: contentOf(q.content),
  total: money(q.total, q.currency),
  terms: doc(q.terms),
  validUntil: q.validUntil,
  sourceVendorName: q.source?.vendor.companyName ?? null,
  sourceVendorTotal: q.source && money(q.source.total, q.source.currency),
  userNote: q.userNote,
  sentAt: q.sentAt,
});
