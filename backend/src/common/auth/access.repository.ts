import { Injectable } from '@nestjs/common';
import { Db } from '../db/db.service.js';

@Injectable()
export class AccessRepository {
  constructor(private readonly db: Db) {}

  vendorOf(profileId: string) {
    return this.db.client.vendor.findUnique({ where: { profileId }, select: { id: true, status: true } });
  }
}
