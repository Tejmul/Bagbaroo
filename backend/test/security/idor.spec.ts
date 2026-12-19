import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { QuotationContent } from '../../src/common/rich-text/content.js';
import { TestApp, type Method, type Person, type VendorPerson } from '../helpers/app.js';
import { operations } from '../helpers/openapi.js';
import {
  adminSends,
  bookedTrip,
  catalogue,
  departure,
  draftTrip,
  sentTrip,
  TRAVELLERS,
  vendorQuotes,
} from '../helpers/trips.js';

/**
 * "Change booking 1 to 2." Person A owns everything below. Person B, who has the same role and a valid
 * token, asks for A's things by id. Every answer must be 404, and not one row may change (SECURITY.md 2.8).
 */
let app: TestApp;
let admin: Person;
let userA: Person;
let userB: Person;
let vendorA: VendorPerson;
let vendorB: VendorPerson;
let content: QuotationContent;
const ids: Record<string, string> = {};

export async function upload(a: TestApp, who: Person, purpose: string, contextId: string, body?: Buffer) {
  const png =
    body ??
    (await sharp({ create: { width: 8, height: 8, channels: 3, background: '#27308A' } })
      .png()
      .toBuffer());
  const slot = await a.ok<{ fileId: string; uploadUrl: string }>('post', '/files/upload-url', who, {
    purpose,
    contentType: 'image/png',
    size: png.length,
    contextId,
  });
  await fetch(slot.uploadUrl, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: new Uint8Array(png) });
  return slot.fileId;
}

beforeAll(async () => {
  app = await TestApp.start();
  admin = await app.admin();
  const goa = (await catalogue(app, 'Goa')).destination.id;
  const bali = (await catalogue(app, 'Bali')).destination.id;
  userA = await app.user();
  userB = await app.user(undefined, 'Someone Else');
  vendorA = await app.vendor('Vendor A', [goa]);
  vendorB = await app.vendor('Vendor B', [bali]);

  ids.draft = (await draftTrip(app, userA, goa)).id;
  ids.open = (await sentTrip(app, userA, goa)).id;
  content = (await app.ok<{ content: QuotationContent }>('get', `/vendor/requests/${ids.open}/quotation`, vendorA))
    .content;
  ids.quoted = (await sentTrip(app, userA, goa)).id;
  await vendorQuotes(app, vendorA, ids.quoted);
  await adminSends(app, admin, ids.quoted);
  ids.dateChange = (await sentTrip(app, userA, goa)).id;
  await app.ok('post', `/admin/trip-requests/${ids.dateChange}/date-change`, admin, { note: 'That day is full' });
  const booked = await bookedTrip(app, { user: userA, vendor: vendorA, admin }, goa);
  Object.assign(ids, { booked: booked.requestId, booking: booked.bookingId, chat: booked.chatId });
  await app.ok('post', `/vendor/bookings/${ids.booking}/itinerary-items`, vendorA, {
    startsAt: departure(31),
    title: 'Boat',
    details: '',
    kind: 'activity',
  });
  ids.item = (await app.db.itineraryItem.findFirstOrThrow()).id;
  ids.chatFile = await upload(app, userA, 'chat_attachment', ids.chat!);
  await app.ok('post', `/files/${ids.chatFile}/complete`, userA);
  ids.vendorFile = await upload(app, vendorA, 'vendor_quotation_attachment', ids.open);
  await app.ok('post', `/files/${ids.vendorFile}/complete`, vendorA);
  ids.pendingFile = await upload(app, userA, 'chat_attachment', ids.chat!);
  // B also has a live trip of their own, so "has nothing at all" cannot be the reason for a 404.
  const own = await bookedTrip(app, { user: userB, vendor: vendorB, admin }, bali);
  Object.assign(ids, { bBooking: own.bookingId, bChat: own.chatId, bRequest: own.requestId });
});
afterAll(() => app.stop());
beforeEach(() => app.resetLimits());

/** A checksum of every row that belongs to someone. */
async function fingerprint() {
  const out: Record<string, string> = {};
  for (const t of [
    'profiles',
    'vendors',
    'trip_requests',
    'travellers',
    'date_change_requests',
    'request_vendors',
    'vendor_quotations',
    'final_quotations',
    'bookings',
    'payments',
    'itinerary_items',
    'chats',
    'chat_members',
    'messages',
    'chat_alerts',
    'files',
  ])
    out[t] = (
      await app.db.$queryRawUnsafe<{ h: string }[]>(
        `SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`,
      )
    )[0]!.h;
  return out;
}

type Case = [method: Method, template: string, id: string, role: 'user' | 'vendor', body?: () => object];
const MATRIX: Case[] = [
  ['get', '/me/trip-requests/{id}', 'draft', 'user'],
  ['patch', '/me/trip-requests/{id}', 'draft', 'user', () => ({ nights: 9 })],
  ['put', '/me/trip-requests/{id}/travellers', 'draft', 'user', () => ({ travellers: TRAVELLERS })],
  ['get', '/me/trip-requests/{id}/plan-options', 'draft', 'user'],
  ['post', '/me/trip-requests/{id}/submit', 'draft', 'user', () => ({ planType: 'basic' })],
  ['post', '/me/trip-requests/{id}/cancel', 'open', 'user'],
  ['get', '/me/trip-requests/{id}/date-change', 'dateChange', 'user'],
  ['post', '/me/trip-requests/{id}/date-change/confirm', 'dateChange', 'user', () => ({ departAt: departure(40) })],
  ['get', '/me/trip-requests/{id}/quotation', 'quoted', 'user'],
  ['get', '/me/trip-requests/{id}/quotation/pdf', 'quoted', 'user'],
  ['post', '/me/trip-requests/{id}/quotation/accept', 'quoted', 'user', () => ({ version: 1, termsAccepted: true })],
  [
    'post',
    '/me/trip-requests/{id}/quotation/request-changes',
    'quoted',
    'user',
    () => ({ version: 1, note: 'Cheaper' }),
  ],
  ['post', '/me/trip-requests/{id}/quotation/decline', 'quoted', 'user', () => ({ version: 1 })],
  ['get', '/me/bookings/{id}', 'booking', 'user'],
  ['get', '/vendor/requests/{id}', 'open', 'vendor'],
  ['post', '/vendor/requests/{id}/decline', 'open', 'vendor', () => ({ reason: 'No' })],
  ['get', '/vendor/requests/{id}/quotation', 'open', 'vendor'],
  [
    'put',
    '/vendor/requests/{id}/quotation',
    'open',
    'vendor',
    () => ({ content, currency: 'INR', notesToAdmin: '', attachmentFileIds: [] }),
  ],
  ['post', '/vendor/requests/{id}/quotation/preview-pdf', 'open', 'vendor'],
  ['post', '/vendor/requests/{id}/quotation/send', 'open', 'vendor'],
  ['get', '/vendor/bookings/{id}', 'booking', 'vendor'],
  [
    'post',
    '/vendor/bookings/{id}/itinerary-items',
    'booking',
    'vendor',
    () => ({ startsAt: departure(31), title: 'Mine', details: '', kind: 'other' }),
  ],
  ['patch', '/vendor/bookings/{id}/itinerary-items/{itemId}', 'booking', 'vendor', () => ({ title: 'Changed' })],
  ['delete', '/vendor/bookings/{id}/itinerary-items/{itemId}', 'booking', 'vendor'],
  ['get', '/chats/{id}', 'chat', 'user'],
  ['get', '/chats/{id}/messages', 'chat', 'user'],
  ['post', '/chats/{id}/messages', 'chat', 'user', () => ({ body: 'Hello', clientId: randomUUID() })],
  ['post', '/chats/{id}/read', 'chat', 'user'],
  ['post', '/files/{id}/complete', 'pendingFile', 'user'],
  ['get', '/files/{id}/url', 'chatFile', 'user'],
];
/** No id of a person's object in the path. Adding to this list is a decision, not a formality. */
const NOT_OWNED = [
  'GET /public/destinations/{id}/availability',
  'GET /public/destinations/{slug}',
  'GET /public/packages/{slug}',
  'GET /public/policies/{kind}',
];

describe('the matrix', () => {
  it('covers every endpoint that has an id in its path', () => {
    const covered = new Set([...MATRIX.map(([m, p]) => `${m.toUpperCase()} ${p}`), ...NOT_OWNED]);
    const missing = operations(app)
      .filter((op) => op.params.length && !op.path.startsWith('/admin/') && !covered.has(op.key))
      .map((op) => op.key);
    expect(missing).toEqual([]);
  });

  it.each(MATRIX)('%s %s of someone else is a 404 and changes nothing', async (method, template, id, role, body) => {
    const path = template.replace('{id}', ids[id]!).replace('{itemId}', ids.item!);
    const before = await fingerprint();
    const intruders = role === 'user' ? [userB] : [vendorB];
    if (template.startsWith('/chats') || template.startsWith('/files')) intruders.push(vendorB);
    for (const who of intruders) {
      const res = await app.call(method, path, who, body?.());
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect((await app.call(method, path, null, body?.())).status).toBe(401);
    expect(await fingerprint()).toEqual(before);
  });

  it('answers the same for an id that does not exist, so nobody can tell the difference', async () => {
    const theirs = await app.call('get', `/me/bookings/${ids.booking}`, userB);
    const nobodys = await app.call('get', `/me/bookings/${randomUUID()}`, userB);
    expect({ ...theirs.body.error, requestId: '' }).toEqual({ ...nobodys.body.error, requestId: '' });
  });

  it('works for the owner, so the 404s above mean "not yours"', async () => {
    for (const [method, template, id, role] of MATRIX.filter(([m]) => m === 'get')) {
      const path = template.replace('{id}', ids[id]!);
      expect((await app.call(method, path, role === 'user' ? userA : vendorA)).status, path).toBe(200);
    }
  });
});

describe('ids hidden in other places', () => {
  it('an itinerary item cannot be reached through a booking of your own', async () => {
    const before = await fingerprint();
    await app
      .call('patch', `/vendor/bookings/${ids.bBooking}/itinerary-items/${ids.item}`, vendorB, { title: 'Taken over' })
      .expect(404);
    await app.call('delete', `/vendor/bookings/${ids.bBooking}/itinerary-items/${ids.item}`, vendorB).expect(404);
    expect(await fingerprint()).toEqual(before);
  });
  it('a file of someone else cannot be attached to a message or a quotation', async () => {
    await app
      .call('post', `/chats/${ids.bChat}/messages`, userB, {
        body: '',
        fileIds: [ids.chatFile],
        clientId: randomUUID(),
      })
      .expect(400);
    const other = (
      await sentTrip(
        app,
        userA,
        (await app.db.tripRequest.findUniqueOrThrow({ where: { id: ids.bRequest! } })).destinationId!,
      )
    ).id;
    const q = await app.ok<{ content: object }>('get', `/vendor/requests/${other}/quotation`, vendorB);
    await app
      .call('put', `/vendor/requests/${other}/quotation`, vendorB, {
        content: q.content,
        currency: 'INR',
        notesToAdmin: '',
        attachmentFileIds: [ids.vendorFile],
      })
      .expect(400);
  });
  it('an upload cannot be aimed at a chat or request of someone else', async () => {
    const slot = { contentType: 'image/png', size: 100 };
    await app
      .call('post', '/files/upload-url', userB, { ...slot, purpose: 'chat_attachment', contextId: ids.chat })
      .expect(404);
    await app
      .call('post', '/files/upload-url', vendorB, {
        ...slot,
        purpose: 'vendor_quotation_attachment',
        contextId: ids.open,
      })
      .expect(404);
    await app.call('post', '/files/upload-url', userB, { ...slot, purpose: 'catalogue_image' }).expect(404);
  });
  it('a vendor attachment opens for that vendor and the admin only', async () => {
    await app.call('get', `/files/${ids.vendorFile}/url`, vendorA).expect(200);
    await app.call('get', `/files/${ids.vendorFile}/url`, admin).expect(200);
    for (const who of [vendorB, userA, userB]) await app.call('get', `/files/${ids.vendorFile}/url`, who).expect(404);
  });
  it('ids in the query string or headers do not choose whose data is returned', async () => {
    const plain = await app.ok<{ items: { id: string }[] }>('get', '/me/trip-requests', userB);
    const res = await app
      .call('get', '/me/trip-requests', userB)
      .set('X-User-Id', userA.id)
      .set('Cookie', userA.cookie);
    expect(res.body.items.map((t: { id: string }) => t.id)).toEqual(plain.items.map((t) => t.id));
    await app.call('get', `/vendor/requests?vendorId=${vendorA.vendorId}`, vendorB).expect(400);
  });
  it('lists contain only your own', async () => {
    for (const [path, who, theirs] of [
      ['/me/trip-requests', userB, ids.open],
      ['/me/bookings', userB, ids.booking],
      ['/vendor/requests', vendorB, ids.open],
      ['/vendor/bookings', vendorB, ids.booking],
      ['/chats', userB, ids.chat],
      ['/chats', vendorB, ids.chat],
    ] as const)
      expect((await app.call('get', path, who).expect(200)).text, path).not.toContain(theirs);
  });
  it('a quotation of one request cannot be used as the source for another', async () => {
    const source = await app.db.vendorQuotation.findFirstOrThrow({ where: { requestId: ids.quoted! } });
    await app
      .call('post', `/admin/trip-requests/${ids.open}/final-quotation`, admin, { sourceVendorQuotationId: source.id })
      .expect(404);
  });
});

it('tells the admin when one account tries many ids', async () => {
  const prober = await app.user();
  for (let i = 0; i < 20; i++) await app.call('get', `/me/bookings/${randomUUID()}`, prober).expect(404);
  expect(
    await app.db.notification.count({
      where: { type: 'security', payload: { path: ['title'], equals: 'Someone may be guessing addresses' } },
    }),
  ).toBe(1);
});
