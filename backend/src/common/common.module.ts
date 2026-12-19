import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ENV, parseEnv } from '../config/env.js';
import { AccessRepository } from './auth/access.repository.js';
import { TokenService } from './auth/token.service.js';
import { Db } from './db/db.service.js';
import { Transactions } from './db/transactions.js';
import { Lockout } from './rate-limit/lockout.js';
import { RateLimiter } from './rate-limit/rate-limiter.js';
import { Realtime } from './realtime/realtime.js';
import { RedisService } from './redis/redis.service.js';

const services = [Db, Transactions, RedisService, RateLimiter, Lockout, Realtime, AccessRepository, TokenService];

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [{ provide: ENV, useFactory: () => parseEnv(process.env) }, ...services],
  exports: [ENV, ...services],
})
export class CommonModule {}
