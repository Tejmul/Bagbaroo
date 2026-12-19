import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { PackageStatus, Prisma, Scope } from '../../generated/prisma/client.js';

const withDestination = { destination: true } satisfies Prisma.PackageInclude;
const visible: Prisma.PackageWhereInput = { status: 'published', destination: { active: true } };

@Injectable()
export class PackagesRepository {
  constructor(private readonly db: Db) {}

  listPublished(filter: { destinationId?: string; scope?: Scope; featured?: boolean }) {
    return this.db.client.package.findMany({
      where: {
        status: 'published',
        destinationId: filter.destinationId,
        featured: filter.featured,
        destination: { active: true, scope: filter.scope },
      },
      orderBy: [{ featured: 'desc' }, { title: 'asc' }],
      include: withDestination,
      take: 200,
    });
  }
  publishedBySlug(slug: string) {
    return this.db.client.package.findFirst({ where: { slug, ...visible }, include: withDestination });
  }
  publishedById(id: string) {
    return this.db.client.package.findFirst({ where: { id, ...visible }, include: withDestination });
  }
  /** The package the basic plan uses when the user came by destination instead of by package. */
  mainFor(destinationId: string) {
    return this.db.client.package.findFirst({
      where: { destinationId, ...visible },
      orderBy: [{ featured: 'desc' }, { createdAt: 'asc' }],
      include: withDestination,
    });
  }
  async slugTaken(slug: string) {
    return Boolean(await this.db.client.package.findUnique({ where: { slug }, select: { id: true } }));
  }

  adminList(_actor: AdminActor) {
    return this.db.client.package.findMany({ orderBy: [{ updatedAt: 'desc' }], include: withDestination, take: 500 });
  }
  adminFind(_actor: AdminActor, id: string) {
    return this.db.client.package.findUnique({ where: { id }, include: withDestination });
  }
  adminCreate(_actor: AdminActor, data: Prisma.PackageUncheckedCreateInput) {
    return this.db.client.package.create({ data, include: withDestination });
  }
  adminUpdate(_actor: AdminActor, id: string, data: Prisma.PackageUncheckedUpdateInput) {
    return this.db.client.package.update({ where: { id }, data, include: withDestination });
  }
  async adminSetStatus(_actor: AdminActor, id: string, from: PackageStatus[], to: PackageStatus) {
    const { count } = await this.db.client.package.updateMany({
      where: { id, status: { in: from } },
      data: { status: to },
    });
    return count === 1;
  }
}

export type PackageRow = NonNullable<Awaited<ReturnType<PackagesRepository['publishedById']>>>;
