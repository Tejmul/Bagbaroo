import { randomCode } from './crypto.js';

export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'item';

/** The plain slug if it is free, otherwise the slug with a short random ending. */
export async function freeSlug(text: string, taken: (slug: string) => Promise<boolean>): Promise<string> {
  const slug = slugify(text);
  return (await taken(slug)) ? `${slug}-${randomCode(5).toLowerCase()}` : slug;
}
