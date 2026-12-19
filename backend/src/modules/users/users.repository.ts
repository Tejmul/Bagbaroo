import { Injectable } from '@nestjs/common';
import type { AdminActor, UserActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { pageArgs } from '../../common/pagination/pagination.js';
import type { Prisma, ProfileStatus } from '../../generated/prisma/client.js';
import type { SearchQuery } from './users.dto.js';

const submitted = { where: { submittedAt: { not: null } } } satisfies Prisma.Profile$tripRequestsArgs;

@Injectable()
export class UsersRepository {
  constructor(private readonly db: Db) {}

  findSelf(actor: UserActor) {
    return this.db.client.profile.findFirst({ where: { id: actor.profileId, role: 'user' } });
  }
  updateSelf(actor: UserActor, displayName: string) {
    return this.db.client.profile.update({ where: { id: actor.profileId, role: 'user' }, data: { displayName } });
  }

  adminList(_actor: AdminActor, q: SearchQuery) {
    const text = q.q?.trim();
    return this.db.client.profile.findMany({
      where: {
        role: 'user',
        ...(text && { OR: [{ displayName: { contains: text, mode: 'insensitive' } }, { phone: { contains: text } }] }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { _count: { select: { tripRequests: submitted } } },
      ...pageArgs(q),
    });
  }
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.profile.findFirst({
      where: { id, role: 'user' },
      include: {
        _count: { select: { tripRequests: submitted } },
        tripRequests: {
          ...submitted,
          orderBy: { createdAt: 'desc' },
          take: 100,
          select: { id: true, reference: true, departAt: true, status: true, destination: { select: { name: true } } },
        },
      },
    });
  }
  async adminSetStatus(_actor: AdminActor, id: string, status: ProfileStatus) {
    const { count } = await this.db.client.profile.updateMany({ where: { id, role: 'user' }, data: { status } });
    return count === 1;
  }
}
