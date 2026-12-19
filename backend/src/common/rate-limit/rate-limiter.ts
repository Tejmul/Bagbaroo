import { Injectable } from '@nestjs/common';
import { rateLimited } from '../errors/app-error.js';
import { RedisService } from '../redis/redis.service.js';

const HIT = `local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('TTL', KEYS[1]) }`;

export interface Limit {
  max: number;
  seconds: number;
}

/** Counters live in Redis, so limits survive restarts and hold across servers (SECURITY.md 9). */
@Injectable()
export class RateLimiter {
  constructor(private readonly redis: RedisService) {}

  /** Counts one attempt and throws 429 when the limit is passed. */
  async hit(key: string, limit: Limit, message?: string): Promise<void> {
    const [count, ttl] = (await this.redis.client.eval(HIT, 1, `rl:${key}`, limit.seconds)) as [number, number];
    if (count > limit.max) throw rateLimited(Math.max(ttl, 1), message);
  }

  /** Throws if the limit is already used up, without counting. Pair with `hit` on failures only. */
  async assertNotLocked(key: string, limit: Limit, message?: string): Promise<void> {
    const [count, ttl] = await Promise.all([this.redis.client.get(`rl:${key}`), this.redis.client.ttl(`rl:${key}`)]);
    if (Number(count ?? 0) >= limit.max) throw rateLimited(Math.max(ttl, 1), message);
  }

  async count(key: string, seconds: number): Promise<number> {
    const [count] = (await this.redis.client.eval(HIT, 1, `rl:${key}`, seconds)) as [number, number];
    return count;
  }

  async clear(key: string): Promise<void> {
    await this.redis.client.del(`rl:${key}`);
  }
}
