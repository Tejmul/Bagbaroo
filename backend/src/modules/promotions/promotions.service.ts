import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Transactions } from '../../common/db/transactions.js';
import { found, invalid } from '../../common/errors/app-error.js';
import { AuditService } from '../audit/audit.service.js';
import { DestinationsService } from '../destinations/destinations.service.js';
import { FilesService } from '../files/files.service.js';
import { PackagesRepository } from '../packages/packages.repository.js';
import { PackagesService } from '../packages/packages.service.js';
import type { AdminPromotionDto, CreatePromotionDto, HomeDto, UpdatePromotionDto } from './promotions.dto.js';
import { PromotionsRepository, type PromotionRow } from './promotions.repository.js';

const toAdmin = (r: PromotionRow, urls: Map<string, string>): AdminPromotionDto => ({
  id: r.id,
  title: r.title,
  body: r.body,
  imageFileId: r.imageFileId,
  imageUrl: (r.imageFileId && urls.get(r.imageFileId)) || null,
  packageId: r.packageId,
  packageTitle: r.package?.title ?? null,
  startsAt: r.startsAt,
  endsAt: r.endsAt,
  active: r.active,
});

@Injectable()
export class PromotionsService {
  constructor(
    private readonly repo: PromotionsRepository,
    private readonly packagesRepo: PackagesRepository,
    private readonly packages: PackagesService,
    private readonly destinations: DestinationsService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
  ) {}

  private images = (rows: PromotionRow[]) =>
    this.files.publicUrls(rows.flatMap((r) => (r.imageFileId ? [r.imageFileId] : [])));

  async home(): Promise<HomeDto> {
    const [live, featuredPackages, destinations] = await Promise.all([
      this.repo.listLive(new Date()),
      this.packages.listPublic({ featured: true }),
      this.destinations.listPublic(),
    ]);
    const urls = await this.images(live);
    return {
      featuredPackages,
      destinations,
      promotions: live.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        imageUrl: (r.imageFileId && urls.get(r.imageFileId)) || null,
        packageSlug: r.package?.status === 'published' ? r.package.slug : null,
      })),
    };
  }

  async list(actor: AdminActor): Promise<AdminPromotionDto[]> {
    const rows = await this.repo.adminList(actor);
    const urls = await this.images(rows);
    return rows.map((r) => toAdmin(r, urls));
  }

  private async check(actor: AdminActor, body: UpdatePromotionDto, startsAt: Date, endsAt: Date) {
    if (endsAt <= startsAt) throw invalid({ endsAt: 'The end must be after the start.' });
    if (body.packageId && !(await this.packagesRepo.adminFind(actor, body.packageId)))
      throw invalid({ packageId: 'Choose a package from the list.' });
    if (body.imageFileId) await this.files.attachable(actor, [body.imageFileId], 'catalogue_image', null);
  }

  create(actor: AdminActor, body: CreatePromotionDto): Promise<AdminPromotionDto> {
    return this.tx.run(async () => {
      const dates = { startsAt: new Date(body.startsAt), endsAt: new Date(body.endsAt) };
      await this.check(actor, body, dates.startsAt, dates.endsAt);
      const row = await this.repo.adminCreate(actor, { ...body, ...dates });
      await this.audit.record(actor, 'promotion.created', 'promotion', row.id, { after: { title: row.title } });
      return toAdmin(row, await this.images([row]));
    });
  }

  update(actor: AdminActor, id: string, body: UpdatePromotionDto): Promise<AdminPromotionDto> {
    return this.tx.run(async () => {
      const before = found(await this.repo.adminFind(actor, id));
      const dates = {
        startsAt: body.startsAt ? new Date(body.startsAt) : before.startsAt,
        endsAt: body.endsAt ? new Date(body.endsAt) : before.endsAt,
      };
      await this.check(actor, body, dates.startsAt, dates.endsAt);
      const row = await this.repo.adminUpdate(actor, id, { ...body, ...dates });
      await this.audit.record(actor, 'promotion.updated', 'promotion', id, { after: body });
      return toAdmin(row, await this.images([row]));
    });
  }

  remove(actor: AdminActor, id: string): Promise<void> {
    return this.tx.run(async () => {
      found(await this.repo.adminFind(actor, id));
      await this.repo.adminUpdate(actor, id, { deletedAt: new Date() });
      await this.audit.record(actor, 'promotion.deleted', 'promotion', id);
    });
  }
}
