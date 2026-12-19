import { Injectable } from '@nestjs/common';
import { Db } from '../../common/db/db.service.js';

@Injectable()
export class HealthRepository {
  constructor(private readonly db: Db) {}
  ping = () => this.db.client.profile.findFirst({ select: { id: true } });
}
