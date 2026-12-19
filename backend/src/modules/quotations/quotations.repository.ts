import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor, VendorActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { QuotationContent } from '../../common/rich-text/content.js';
import type { Prisma } from '../../generated/prisma/client.js';

const json = (v: unknown) => v as Prisma.InputJsonValue;
const source = {
  source: { include: { vendor: { include: { profile: { select: { email: true } } } } } },
} satisfies Prisma.FinalQuotationInclude;

@Injectable()
export class QuotationsRepository {
  constructor(private readonly db: Db) {}

  // ── template ──────────────────────────────────────────────────────
  template() {
    return this.db.client.quotationTemplate.findUniqueOrThrow({ where: { id: 1 } });
  }
  adminUpdateTemplate(
    _actor: AdminActor,
    t: { logoFileId: string | null; header: unknown; footer: unknown; sections: unknown; defaultTerms: unknown },
  ) {
    return this.db.client.quotationTemplate.update({
      where: { id: 1 },
      data: {
        logoFileId: t.logoFileId,
        header: json(t.header),
        footer: json(t.footer),
        sections: json(t.sections),
        defaultTerms: json(t.defaultTerms),
      },
    });
  }

  // ── vendor quotations ─────────────────────────────────────────────
  async createDrafts(requestId: string, vendorIds: string[], content: QuotationContent, total: number) {
    await this.db.client.vendorQuotation.createMany({
      data: vendorIds.map((vendorId) => ({ requestId, vendorId, content: json(content), total })),
      skipDuplicates: true,
    });
  }
  async removeDrafts(requestId: string, vendorId: string) {
    await this.db.client.vendorQuotation.deleteMany({ where: { requestId, vendorId, status: 'draft' } });
  }
  latestForVendor(actor: VendorActor, requestId: string) {
    return this.db.client.vendorQuotation.findFirst({
      where: { requestId, vendorId: actor.vendorId },
      orderBy: { version: 'desc' },
    });
  }
  createVersion(actor: VendorActor, requestId: string, version: number, data: VendorDraft) {
    return this.db.client.vendorQuotation.create({
      data: { ...data, content: json(data.content), requestId, vendorId: actor.vendorId, version },
    });
  }
  async saveDraft(actor: VendorActor, id: string, data: VendorDraft) {
    const { count } = await this.db.client.vendorQuotation.updateMany({
      where: { id, vendorId: actor.vendorId, status: 'draft' },
      data: { ...data, content: json(data.content) },
    });
    return count === 1;
  }
  async submit(actor: VendorActor, id: string) {
    const { count } = await this.db.client.vendorQuotation.updateMany({
      where: { id, vendorId: actor.vendorId, status: 'draft' },
      data: { status: 'submitted', submittedAt: new Date() },
    });
    return count === 1;
  }
  adminSubmitted(_actor: AdminActor, requestId: string) {
    return this.db.client.vendorQuotation.findMany({
      where: { requestId, status: 'submitted' },
      orderBy: { version: 'desc' },
      include: { vendor: { select: { companyName: true } } },
    });
  }
  adminSubmittedOne(_actor: AdminActor, requestId: string, id: string) {
    return this.db.client.vendorQuotation.findFirst({ where: { id, requestId, status: 'submitted' } });
  }

  /** Names and contacts of every company asked for this trip, for the check before sending (SECURITY.md 4). */
  adminVendorIdentifiers(_actor: AdminActor, requestId: string) {
    return this.db.client.vendor.findMany({
      where: { invitations: { some: { requestId } } },
      select: { companyName: true, contactPerson: true, contactPhone: true, profile: { select: { email: true } } },
    });
  }

  // ── final quotations ──────────────────────────────────────────────
  adminLatest(_actor: AdminActor, requestId: string) {
    return this.db.client.finalQuotation.findFirst({
      where: { requestId },
      orderBy: { version: 'desc' },
      include: source,
    });
  }
  async hasDraftFinal(requestId: string) {
    return Boolean(
      await this.db.client.finalQuotation.findFirst({ where: { requestId, status: 'draft' }, select: { id: true } }),
    );
  }
  adminCreate(
    _actor: AdminActor,
    data: {
      requestId: string;
      version: number;
      content: unknown;
      total: number;
      terms: unknown;
      sourceVendorQuotationId: string | null;
    },
  ) {
    return this.db.client.finalQuotation.create({
      data: { ...data, content: json(data.content), terms: json(data.terms) },
    });
  }
  async adminSaveDraft(
    _actor: AdminActor,
    requestId: string,
    data: {
      content: unknown;
      total: number;
      terms?: unknown;
      validUntil?: Date | null;
      sourceVendorQuotationId?: string | null;
    },
  ) {
    const { count } = await this.db.client.finalQuotation.updateMany({
      where: { requestId, status: 'draft' },
      data: {
        ...data,
        content: json(data.content),
        ...(data.terms !== undefined && { terms: json(data.terms) }),
      } as Prisma.FinalQuotationUncheckedUpdateManyInput,
    });
    return count === 1;
  }
  /** Sends the draft only if it is still the one that was turned into the PDF. */
  async adminSend(
    _actor: AdminActor,
    draft: { id: string; requestId: string; updatedAt: Date },
    data: { validUntil: Date; pdfFileId: string },
  ) {
    await this.db.client.finalQuotation.updateMany({
      where: { requestId: draft.requestId, status: { in: ['sent', 'changes_requested', 'expired'] } },
      data: { status: 'superseded' },
    });
    const { count } = await this.db.client.finalQuotation.updateMany({
      where: { id: draft.id, status: 'draft', updatedAt: draft.updatedAt },
      data: { ...data, status: 'sent', sentAt: new Date() },
    });
    return count === 1;
  }

  /** The latest quotation the user may see: never a draft, never an old version. */
  latestForUser(actor: UserActor, requestId: string) {
    return this.db.client.finalQuotation.findFirst({
      where: {
        requestId,
        status: { notIn: ['draft', 'superseded'] },
        request: { userId: actor.profileId, deletedAt: null },
      },
      orderBy: { version: 'desc' },
      include: { pdf: true, source: { select: { vendorId: true } } },
    });
  }
  /** Owner, version, status and validity are all checked in the statement that records the decision. */
  async decide(
    actor: UserActor,
    requestId: string,
    version: number,
    status: 'accepted' | 'changes_requested' | 'declined',
    data: { userNote?: string; termsAcceptedAt?: Date } = {},
  ) {
    const now = new Date();
    const { count } = await this.db.client.finalQuotation.updateMany({
      where: {
        requestId,
        version,
        status: 'sent',
        validUntil: { gt: now },
        request: { userId: actor.profileId, status: 'quotation_sent', deletedAt: null },
      },
      data: { ...data, status, decidedAt: now },
    });
    return count === 1;
  }
  /** A changed travel date makes an earlier quotation wrong, so it can no longer be accepted. */
  async supersedeSent(requestId: string) {
    await this.db.client.finalQuotation.updateMany({
      where: { requestId, status: { in: ['sent', 'changes_requested', 'expired'] } },
      data: { status: 'superseded' },
    });
  }
  async dropDraftFinals(requestId: string) {
    await this.db.client.finalQuotation.deleteMany({ where: { requestId, status: 'draft' } });
  }

  // ── background ────────────────────────────────────────────────────
  private readonly trip = {
    request: { include: { destination: { select: { name: true } } } },
  } satisfies Prisma.FinalQuotationInclude;
  sentPastValidity(now: Date) {
    return this.db.client.finalQuotation.findMany({
      where: { status: 'sent', validUntil: { lte: now }, request: { status: 'quotation_sent' } },
      include: this.trip,
      take: 200,
    });
  }
  async expire(id: string) {
    return (
      (
        await this.db.client.finalQuotation.updateMany({
          where: { id, status: 'sent', validUntil: { lte: new Date() } },
          data: { status: 'expired' },
        })
      ).count === 1
    );
  }
  expiringSoon(now: Date, until: Date) {
    return this.db.client.finalQuotation.findMany({
      where: {
        status: 'sent',
        remindedAt: null,
        validUntil: { gt: now, lte: until },
        request: { status: 'quotation_sent' },
      },
      include: this.trip,
      take: 200,
    });
  }
  async markReminded(id: string) {
    return (
      (
        await this.db.client.finalQuotation.updateMany({
          where: { id, remindedAt: null },
          data: { remindedAt: new Date() },
        })
      ).count === 1
    );
  }
}

export interface VendorDraft {
  content: QuotationContent;
  total: number;
  currency: string;
  notesToAdmin: string;
  attachmentFileIds: string[];
}
export type FinalRow = NonNullable<Awaited<ReturnType<QuotationsRepository['adminLatest']>>>;
