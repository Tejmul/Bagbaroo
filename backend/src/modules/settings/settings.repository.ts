import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Db } from '../../common/db/db.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

/** Settings belong to nobody, so reads take no actor; only the admin writes. */
@Injectable()
export class SettingsRepository {
  constructor(private readonly db: Db) {}

  all(keys: string[]) {
    return this.db.client.setting.findMany({ where: { key: { in: keys } } });
  }

  async adminPut(_actor: AdminActor, key: string, value: unknown) {
    const json = value as Prisma.InputJsonValue;
    await this.db.client.setting.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
  }
}
