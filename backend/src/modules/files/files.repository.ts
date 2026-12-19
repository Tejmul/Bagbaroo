import { Injectable } from '@nestjs/common';
import type { Actor, VendorActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { FilePurpose, FileStatus, Prisma } from '../../generated/prisma/client.js';

@Injectable()
export class FilesRepository {
  constructor(private readonly db: Db) {}

  isChatMember(actor: Actor, chatId: string) {
    return this.db.client.chatMember.findUnique({
      where: { chatId_profileId: { chatId, profileId: actor.profileId } },
      select: { chatId: true },
    });
  }
  isInvited(actor: VendorActor, requestId: string) {
    return this.db.client.requestVendor.findUnique({
      where: { requestId_vendorId: { requestId, vendorId: actor.vendorId } },
      select: { requestId: true },
    });
  }

  create(
    actor: Actor | null,
    data: {
      purpose: FilePurpose;
      contextId?: string | null;
      storageKey: string;
      contentType: string;
      size: number;
      status?: FileStatus;
      public?: boolean;
    },
  ) {
    return this.db.client.file.create({ data: { ...data, uploadedBy: actor?.profileId ?? null } });
  }
  findOwnPending(actor: Actor, id: string) {
    return this.db.client.file.findFirst({ where: { id, uploadedBy: actor.profileId, status: 'pending' } });
  }
  /** Claims the pending file, so two "complete" calls cannot both process it. */
  async finish(
    actor: Actor,
    id: string,
    data: { status: FileStatus; storageKey?: string; contentType?: string; size?: number; public?: boolean },
  ) {
    const { count } = await this.db.client.file.updateMany({
      where: { id, uploadedBy: actor.profileId, status: 'pending' },
      data,
    });
    return count === 1;
  }

  /** Finds a file only if it belongs to something the caller may reach (SECURITY.md 2.3). */
  async findReachable(actor: Actor, id: string) {
    if (actor.role === 'admin') return this.db.client.file.findFirst({ where: { id, status: 'ready' } });
    const chats = await this.db.client.chatMember.findMany({
      where: { profileId: actor.profileId },
      select: { chatId: true },
    });
    const reach: Prisma.FileWhereInput[] = [
      { purpose: 'chat_attachment', contextId: { in: chats.map((c) => c.chatId) } },
    ];
    if (actor.role === 'vendor') reach.push({ purpose: 'vendor_quotation_attachment', uploadedBy: actor.profileId });
    return this.db.client.file.findFirst({ where: { id, status: 'ready', OR: reach } });
  }

  /** Files the caller uploaded for this exact purpose and context; used before attaching them to something. */
  findOwnReady(actor: Actor, ids: string[], purpose: FilePurpose, contextId: string | null) {
    return this.db.client.file.findMany({
      where: { id: { in: ids }, uploadedBy: actor.profileId, purpose, contextId, status: 'ready' },
    });
  }

  byIds(ids: string[]) {
    return this.db.client.file.findMany({ where: { id: { in: ids }, status: 'ready' } });
  }

  stalePending(before: Date) {
    return this.db.client.file.findMany({
      where: { status: { in: ['pending', 'rejected'] }, createdAt: { lt: before } },
      take: 200,
    });
  }
  async remove(id: string) {
    await this.db.client.file.delete({ where: { id } });
  }
}
