import { Injectable } from '@nestjs/common';
import { Db } from './db.service.js';

/** What services use to make several steps one unit. Gives no access to queries. */
@Injectable()
export class Transactions {
  constructor(private readonly db: Db) {}
  run = <T>(fn: () => Promise<T>): Promise<T> => this.db.transaction(fn);
  afterCommit = (task: () => unknown): Promise<void> => this.db.afterCommit(task);
}
