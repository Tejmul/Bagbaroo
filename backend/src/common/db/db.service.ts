import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import { ENV, type Env } from '../../config/env.js';
import { loggable } from '../errors/loggable.js';

interface Tx {
  client: Prisma.TransactionClient;
  after: (() => unknown)[];
}

/**
 * The only door to the database, used only by *.repository.ts files.
 * `client` is the surrounding transaction when there is one, so services can group
 * several repository calls into one unit with `Transactions` without touching Prisma.
 */
@Injectable()
export class Db implements OnModuleDestroy {
  private readonly prisma: PrismaClient;
  private readonly als = new AsyncLocalStorage<Tx>();
  private readonly logger = new Logger('Db');

  constructor(@Inject(ENV) env: Env) {
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 10 }) });
  }

  get client(): Prisma.TransactionClient {
    return this.als.getStore()?.client ?? this.prisma;
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (this.als.getStore()) return fn();
    const after: Tx['after'] = [];
    const result = await this.prisma.$transaction((client) => this.als.run({ client, after }, fn), { timeout: 15_000 });
    for (const task of after) await this.runSafely(task);
    return result;
  }

  /** Emails, SMS and socket events wait for the commit, so nobody hears about a change that was rolled back. */
  async afterCommit(task: () => unknown): Promise<void> {
    const tx = this.als.getStore();
    if (tx) tx.after.push(task);
    else await this.runSafely(task);
  }

  private async runSafely(task: () => unknown) {
    try {
      await this.als.exit(task as () => Promise<unknown>);
    } catch (e) {
      this.logger.error({ msg: 'after-commit task failed', err: loggable(e) });
    }
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }
}
