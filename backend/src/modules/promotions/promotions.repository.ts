import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

const withPackage = {
  package: { select: { slug: true, title: true, status: true } },
} satisfies Prisma.PromotionInclude;

@Injectable()
export class PromotionsRepository {
  constructor(private readonly db: Db) {}

  listLive(now: Date) {
    return this.db.client.promotion.findMany({
      where: { active: true, deletedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: { startsAt: 'desc' },
      include: withPackage,
      take: 10,
    });
  }
  adminList(_actor: AdminActor) {
    return this.db.client.promotion.findMany({
      where: { deletedAt: null },
      orderBy: { startsAt: 'desc' },
      include: withPackage,
      take: 200,
    });
  }
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.promotion.findFirst({ where: { id, deletedAt: null }, include: withPackage });
  }
  adminCreate(_actor: AdminActor, data: Prisma.PromotionUncheckedCreateInput) {
    return this.db.client.promotion.create({ data, include: withPackage });
  }
  adminUpdate(_actor: AdminActor, id: string, data: Prisma.PromotionUncheckedUpdateInput) {
    return this.db.client.promotion.update({ where: { id }, data, include: withPackage });
  }
}

export type PromotionRow = Awaited<ReturnType<PromotionsRepository['adminList']>>[number];
