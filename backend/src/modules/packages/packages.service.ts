import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { freeSlug } from '../../common/crypto/slug.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, invalid } from '../../common/errors/app-error.js';
import { docText, emptyDoc, type RichDoc } from '../../common/rich-text/rich-text.js';
import { AuditService } from '../audit/audit.service.js';
import { DestinationsRepository } from '../destinations/destinations.repository.js';
import { FilesService } from '../files/files.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type {
  AdminPackageDto,
  CreatePackageDto,
  PublicPackageCardDto,
  PublicPackageDto,
  UpdatePackageDto,
} from './packages.dto.js';
import { toAdminPackage, toPackageCard, toPublicPackage } from './packages.mapper.js';
import { PackagesRepository, type PackageRow } from './packages.repository.js';

@Injectable()
export class PackagesService {
  constructor(
    private readonly repo: PackagesRepository,
    private readonly destinations: DestinationsRepository,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
  ) {}

  private images = (rows: PackageRow[]) => this.files.publicUrls(rows.flatMap((r) => r.imageFileIds));

  async listPublic(filter: {
    destinationId?: string;
    scope?: 'domestic' | 'international';
    featured?: boolean;
  }): Promise<PublicPackageCardDto[]> {
    const rows = await this.repo.listPublished(filter);
    const urls = await this.images(rows);
    return rows.map((r) => toPackageCard(r, urls));
  }
  async publicBySlug(slug: string): Promise<PublicPackageDto> {
    const row = found(await this.repo.publishedBySlug(slug));
    return toPublicPackage(row, await this.images([row]));
  }
  card = async (row: PackageRow): Promise<PublicPackageCardDto> => toPackageCard(row, await this.images([row]));

  async adminList(actor: AdminActor): Promise<AdminPackageDto[]> {
    const rows = await this.repo.adminList(actor);
    const urls = await this.images(rows);
    return rows.map((r) => toAdminPackage(r, urls));
  }
  async adminGet(actor: AdminActor, id: string): Promise<AdminPackageDto> {
    const row = found(await this.repo.adminFind(actor, id));
    return toAdminPackage(row, await this.images([row]));
  }

  adminCreate(actor: AdminActor, body: CreatePackageDto): Promise<AdminPackageDto> {
    return this.tx.run(async () => {
      if (!(await this.destinations.adminFind(actor, body.destinationId)))
        throw invalid({ destinationId: 'Choose a destination.' });
      const slug = await freeSlug(body.title, (s) => this.repo.slugTaken(s));
      const row = await this.repo.adminCreate(actor, {
        ...body,
        slug,
        itinerary: emptyDoc(),
        inclusions: emptyDoc(),
        exclusions: emptyDoc(),
      });
      await this.audit.record(actor, 'package.created', 'package', row.id, { after: { title: row.title } });
      return toAdminPackage(row, new Map());
    });
  }

  adminUpdate(actor: AdminActor, id: string, body: UpdatePackageDto): Promise<AdminPackageDto> {
    return this.tx.run(async () => {
      const before = found(await this.repo.adminFind(actor, id));
      if (body.destinationId && !(await this.destinations.adminFind(actor, body.destinationId)))
        throw invalid({ destinationId: 'Choose a destination.' });
      const fresh = body.imageFileIds?.filter((f) => !before.imageFileIds.includes(f)) ?? [];
      if (fresh.length) await this.files.attachable(actor, fresh, 'catalogue_image', null);
      const places = body.places?.map((p) => p.trim()).filter(Boolean);
      const row = await this.repo.adminUpdate(actor, id, {
        ...body,
        ...(places && { places }),
      } as Prisma.PackageUncheckedUpdateInput);
      if (row.status === 'published') assertComplete(row);
      await this.audit.record(actor, 'package.updated', 'package', id, { before: rates(before), after: rates(row) });
      return toAdminPackage(row, await this.images([row]));
    });
  }

  publish(actor: AdminActor, id: string): Promise<AdminPackageDto> {
    return this.tx.run(async () => {
      assertComplete(found(await this.repo.adminFind(actor, id)));
      await this.repo.adminSetStatus(actor, id, ['draft', 'archived'], 'published');
      await this.audit.record(actor, 'package.published', 'package', id);
      return this.adminGet(actor, id);
    });
  }
  archive(actor: AdminActor, id: string): Promise<AdminPackageDto> {
    return this.tx.run(async () => {
      found(await this.repo.adminFind(actor, id));
      if (!(await this.repo.adminSetStatus(actor, id, ['draft', 'published', 'archived'], 'archived')))
        throw conflict('This package has already changed.');
      await this.audit.record(actor, 'package.archived', 'package', id);
      return this.adminGet(actor, id);
    });
  }
}

const rates = (r: PackageRow) => ({
  title: r.title,
  adult3: r.rateAdultNight3Star,
  adult4: r.rateAdultNight4Star,
  adult5: r.rateAdultNight5Star,
  child: r.rateChildNight,
  breakfast: r.rateBreakfast,
  lunch: r.rateLunch,
  dinner: r.rateDinner,
});

/** A published package must be able to price any trip a user can describe. */
function assertComplete(r: PackageRow) {
  const missing: Record<string, string> = {};
  if (!r.places.length) missing.places = 'Add at least one place.';
  if (!docText(r.itinerary as unknown as RichDoc).trim()) missing.itinerary = 'Write the day-by-day plan.';
  if (!docText(r.inclusions as unknown as RichDoc).trim()) missing.inclusions = 'Say what is included.';
  for (const key of [
    'rateAdultNight3Star',
    'rateAdultNight4Star',
    'rateAdultNight5Star',
    'rateChildNight',
    'rateBreakfast',
    'rateLunch',
    'rateDinner',
  ] as const)
    if (r[key] <= 0) missing[key] = 'Enter a rate.';
  if (Object.keys(missing).length) throw invalid(missing, 'This package is not complete yet.');
}
