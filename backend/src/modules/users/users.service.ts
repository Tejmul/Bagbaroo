import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor } from '../../common/auth/actor.js';
import { TokenService } from '../../common/auth/token.service.js';
import { found, notFound } from '../../common/errors/app-error.js';
import { toPage } from '../../common/pagination/pagination.js';
import { Realtime } from '../../common/realtime/realtime.js';
import { AuditService } from '../audit/audit.service.js';
import { SessionService } from '../auth/session.service.js';
import type { AdminUserDto, AdminUserListDto, AdminUserRowDto, MeDto, SearchQuery } from './users.dto.js';
import { UsersRepository } from './users.repository.js';

interface Row {
  id: string;
  displayName: string;
  phone: string | null;
  status: 'active' | 'blocked';
  createdAt: Date;
  _count: { tripRequests: number };
}
const toMe = (r: Pick<Row, 'id' | 'displayName' | 'phone'>): MeDto => ({
  id: r.id,
  displayName: r.displayName,
  phone: r.phone ?? '',
});
const toRow = (r: Row): AdminUserRowDto => ({
  id: r.id,
  displayName: r.displayName,
  phone: r.phone ?? '',
  status: r.status,
  trips: r._count.tripRequests,
  joinedAt: r.createdAt,
});

@Injectable()
export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly tokens: TokenService,
    private readonly realtime: Realtime,
  ) {}

  me = async (actor: UserActor): Promise<MeDto> => toMe(found(await this.repo.findSelf(actor)));
  updateMe = async (actor: UserActor, displayName: string): Promise<MeDto> =>
    toMe(await this.repo.updateSelf(actor, displayName));

  list = async (actor: AdminActor, q: SearchQuery): Promise<AdminUserListDto> =>
    toPage(await this.repo.adminList(actor, q), q, toRow);

  async get(actor: AdminActor, id: string): Promise<AdminUserDto> {
    const row = found(await this.repo.adminFind(actor, id));
    return {
      ...toRow(row),
      requests: row.tripRequests.map((t) => ({
        id: t.id,
        reference: t.reference,
        destination: t.destination?.name ?? '',
        departAt: t.departAt,
        status: t.status,
      })),
    };
  }

  async block(actor: AdminActor, id: string) {
    if (!(await this.repo.adminSetStatus(actor, id, 'blocked'))) throw notFound();
    await this.tokens.revokeProfile(id);
    await this.sessions.endAll(id);
    this.realtime.endSessions(id);
    await this.audit.record(actor, 'user.blocked', 'profile', id);
  }
  async unblock(actor: AdminActor, id: string) {
    if (!(await this.repo.adminSetStatus(actor, id, 'active'))) throw notFound();
    await this.tokens.restoreProfile(id);
    await this.audit.record(actor, 'user.unblocked', 'profile', id);
  }
}
