import { Injectable } from '@nestjs/common';
import { rateLimited } from '../errors/app-error.js';
import { RedisService } from '../redis/redis.service.js';
import { RateLimiter } from './rate-limiter.js';

const WINDOW = 15 * 60;
const MAX_FAILURES = 5;
const MESSAGE = 'Too many wrong attempts. Please wait and try again.';

/** Five failures lock the subject for 15 minutes; each further lock within a day lasts twice as long. */
@Injectable()
export class Lockout {
  constructor(
    private readonly redis: RedisService,
    private readonly limiter: RateLimiter,
  ) {}

  /** Counts the attempt before it is checked, so parallel guesses cannot slip past the limit. */
  async attempt(subject: string): Promise<void> {
    const ttl = await this.redis.client.ttl(`lock:${subject}`);
    if (ttl > 0) throw rateLimited(ttl, MESSAGE);
    const used = await this.limiter.count(`fail:${subject}`, WINDOW);
    if (used > MAX_FAILURES) throw rateLimited(await this.lock(subject), MESSAGE);
  }

  /** Call after a wrong attempt. Returns true if it has just locked the subject. */
  async failed(subject: string): Promise<boolean> {
    const used = Number((await this.redis.client.get(`rl:fail:${subject}`)) ?? 0);
    if (used < MAX_FAILURES) return false;
    await this.lock(subject);
    return true;
  }

  async succeeded(subject: string) {
    await this.limiter.clear(`fail:${subject}`);
  }

  private async lock(subject: string): Promise<number> {
    const times = await this.redis.client.incr(`locks:${subject}`);
    if (times === 1) await this.redis.client.expire(`locks:${subject}`, 24 * 3600);
    const seconds = WINDOW * 2 ** Math.min(times - 1, 6);
    await this.redis.client.set(`lock:${subject}`, '1', 'EX', seconds);
    await this.limiter.clear(`fail:${subject}`);
    return seconds;
  }
}
