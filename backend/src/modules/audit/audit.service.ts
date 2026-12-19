import { Injectable } from '@nestjs/common';
import type { Actor, AdminActor } from '../../common/auth/actor.js';
import { requestContext } from '../../common/context/request-context.js';
import { toPage } from '../../common/pagination/pagination.js';
import type { AuditEntryDto, AuditListDto, AuditQuery } from './audit.dto.js';
import { AuditRepository } from './audit.repository.js';

type Who = Pick<Actor, 'profileId' | 'role'> | 'system' | 'anonymous';

@Injectable()
export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  /** Written inside the caller's transaction, so a change and its record succeed or fail together. */
  async record(
    who: Who,
    action: string,
    entity: string,
    entityId: string | null,
    change: { before?: unknown; after?: unknown } = {},
  ) {
    const { ip, requestId } = requestContext.get();
    await this.repo.append({
      actorId: typeof who === 'string' ? null : who.profileId,
      actorRole: typeof who === 'string' ? who : who.role,
      action,
      entity,
      entityId,
      ip,
      requestId,
      ...change,
    });
  }

  async list(actor: AdminActor, q: AuditQuery): Promise<AuditListDto> {
    const rows = await this.repo.adminList(actor, q);
    const names = await this.names(actor, rows);
    return toPage(rows, q, (r): AuditEntryDto => ({
      id: r.id,
      at: r.createdAt,
      actorRole: r.actorRole,
      actorName: names(r.actorId),
      action: r.action,
      entity: r.entity,
      entityId: r.entityId,
      before: r.before as Record<string, unknown> | null,
      after: r.after as Record<string, unknown> | null,
      ip: r.ip,
    }));
  }

  async history(actor: AdminActor, entity: string, entityId: string) {
    const rows = await this.repo.adminForEntity(actor, entity, entityId);
    const names = await this.names(actor, rows);
    return rows.map((r) => ({
      at: r.createdAt,
      actorRole: r.actorRole,
      actorName: names(r.actorId),
      action: r.action,
      detail: r.after as Record<string, unknown> | null,
    }));
  }

  private async names(actor: AdminActor, rows: { actorId: string | null }[]) {
    const ids = [...new Set(rows.flatMap((r) => (r.actorId ? [r.actorId] : [])))];
    const people = new Map(
      (await this.repo.adminNames(actor, ids)).map((p) => [p.id, p.vendor?.companyName || p.displayName]),
    );
    return (id: string | null) => (id ? (people.get(id) ?? '') : '');
  }
}
