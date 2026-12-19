import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuditQuery } from './audit.dto.js';

export interface AuditEntry {
  actorId: string | null;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  before?: unknown;
  after?: unknown;
  ip: string;
  requestId: string;
}

@Injectable()
export class AuditRepository {
  constructor(private readonly db: Db) {}

  async append(entry: AuditEntry) {
    await this.db.client.auditLog.create({ data: entry as Prisma.AuditLogUncheckedCreateInput });
  }

  adminList(_actor: AdminActor, q: AuditQuery) {
    return this.db.client.auditLog.findMany({
      where: {
        entity: q.entity,
        actorId: q.actorId,
        createdAt: { gte: q.from ? new Date(q.from) : undefined, lte: q.to ? new Date(q.to) : undefined },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...pageArgs(q),
    });
  }

  adminForEntity(_actor: AdminActor, entity: string, entityId: string) {
    return this.db.client.auditLog.findMany({ where: { entity, entityId }, orderBy: { createdAt: 'desc' }, take: 200 });
  }

  /** Display names for the people in a list of entries. */
  adminNames(_actor: AdminActor, ids: string[]) {
    return this.db.client.profile.findMany({
      where: { id: { in: ids } },
      select: { id: true, displayName: true, vendor: { select: { companyName: true } } },
    });
  }
}
