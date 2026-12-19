import { Injectable } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.service.js';
import { HealthRepository } from './health.repository.js';

@Injectable()
export class HealthService {
  constructor(
    private readonly repo: HealthRepository,
    private readonly redis: RedisService,
  ) {}

  async check() {
    await Promise.all([this.repo.ping(), this.redis.client.ping()]);
  }
}
