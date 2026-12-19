import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import { DAY, toDbDate } from '../../common/time/time.js';
import type { Prisma, Scope } from '../../generated/prisma/client.js';

const counts = {
  _count: { select: { packages: { where: { status: 'published' } }, vendors: true } },
} satisfies Prisma.DestinationInclude;

@Injectable()
export class DestinationsRepository {
  constructor(private readonly db: Db) {}

  // Public reads only ever see active destinations.
  listActive(scope?: Scope) {
    return this.db.client.destination.findMany({ where: { active: true, scope }, orderBy: { name: 'asc' } });
  }
  activeBySlug(slug: string) {
    return this.db.client.destination.findFirst({ where: { slug, active: true } });
  }
  activeById(id: string) {
    return this.db.client.destination.findFirst({ where: { id, active: true } });
  }
  blockedBetween(destinationId: string, from: string, to: string) {
    return this.db.client.blockedDate.findMany({
      where: { destinationId, date: { gte: toDbDate(from), lte: toDbDate(to) } },
    });
  }
  /** Start times of confirmed trips around a range of dates, a day wider on each side for time zones. */
  async startsBetween(destinationId: string, from: string, to: string) {
    const rows = await this.db.client.booking.findMany({
      where: {
        status: { in: ['confirmed', 'in_progress', 'completed'] },
        request: {
          destinationId,
          departAt: { gte: new Date(toDbDate(from).getTime() - DAY), lte: new Date(toDbDate(to).getTime() + 2 * DAY) },
        },
      },
      select: { request: { select: { departAt: true } } },
    });
    return rows.flatMap((r) => (r.request.departAt ? [r.request.departAt] : []));
  }
  async slugTaken(slug: string) {
    return Boolean(await this.db.client.destination.findUnique({ where: { slug }, select: { id: true } }));
  }

  adminList(_actor: AdminActor) {
    return this.db.client.destination.findMany({ orderBy: [{ active: 'desc' }, { name: 'asc' }], include: counts });
  }
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.destination.findUnique({ where: { id }, include: counts });
  }
  adminCreate(_actor: AdminActor, data: Prisma.DestinationUncheckedCreateInput) {
    return this.db.client.destination.create({ data, include: counts });
  }
  adminUpdate(_actor: AdminActor, id: string, data: Prisma.DestinationUncheckedUpdateInput) {
    return this.db.client.destination.update({ where: { id }, data, include: counts });
  }
  async adminSetBlocked(
    _actor: AdminActor,
    destinationId: string,
    block: { date: string; reason: string }[],
    unblock: string[],
  ) {
    await this.db.client.blockedDate.deleteMany({
      where: { destinationId, date: { in: [...unblock, ...block.map((b) => b.date)].map(toDbDate) } },
    });
    await this.db.client.blockedDate.createMany({
      data: block.map((b) => ({ destinationId, date: toDbDate(b.date), reason: b.reason })),
      skipDuplicates: true,
    });
  }
}
