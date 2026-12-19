import type { PageQuery } from './pagination.dto.js';

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** Asks for one row more than needed, to know whether another page exists. */
export const pageArgs = (q: PageQuery) => ({
  take: (q.limit ?? 20) + 1,
  ...(q.cursor && { cursor: { id: q.cursor }, skip: 1 }),
});

export function toPage<R extends { id: string }, T>(rows: R[], q: PageQuery, map: (row: R) => T): Page<T> {
  const limit = q.limit ?? 20;
  const items = rows.slice(0, limit);
  return { items: items.map(map), nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
}
