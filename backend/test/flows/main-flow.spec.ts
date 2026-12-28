import { afterAll, beforeAll, expect, it } from 'vitest';
import type { UserTripRequestDto, VendorRequestDto } from '../../src/modules/trip-requests/trip-requests.dto.js';
import { TestApp, type Person, type VendorPerson } from '../helpers/app.js';
import { adminSends, catalogue, sentTrip, vendorQuotes } from '../helpers/trips.js';

let app: TestApp;
let user: Person;
let vendor: VendorPerson;
let other: VendorPerson;
let admin: Person;
let destinationId: string;

beforeAll(async () => {
  app = await TestApp.start();
  destinationId = (await catalogue(app)).destination.id;
  vendor = await app.vendor('Sea Breeze', [destinationId]);
  other = await app.vendor('Coconut Trail', [destinationId]);
  user = await app.user();
  admin = await app.admin();
});
afterAll(() => app.stop());

it('takes a basic request from the wizard to a confirmed trip with a chat', async () => {
  const sent = await sentTrip(app, user, destinationId);
  expect(sent.status).toBe('open_for_quotes');
  // 4 nights x (2 adults x 3,000 + 1 child x 1,000) + 4 nights x 3 people x 200
  expect(sent.basicPrice).toEqual({ amount: 3_040_000, currency: 'INR' });

  const seen = await app.ok<VendorRequestDto>('get', `/vendor/requests/${sent.id}`, vendor);
  expect(seen).toMatchObject({
    invitationStatus: 'viewed',
    canQuote: true,
    childAges: [7],
    myQuotation: { status: 'draft', total: { amount: 3_040_000 } },
  });
  await vendorQuotes(app, vendor, sent.id);

  const queue = await app.ok<{ queue: { kind: string; requestId: string }[] }>('get', '/admin/today', admin);
  expect(queue.queue).toContainEqual(expect.objectContaining({ kind: 'finalise', requestId: sent.id }));
  const { version } = await adminSends(app, admin, sent.id);

  const quotation = await app.ok<{ total: object; summary: object[]; content: object }>(
    'get',
    `/me/trip-requests/${sent.id}/quotation`,
    user,
  );
  expect(quotation.total).toEqual({ amount: 3_300_000, currency: 'INR' });
  expect(quotation.summary).toContainEqual({ label: 'Arriving', value: expect.stringContaining('10:30 (IST)') });
  // 4 nights are 5 days, though the package only describes one.
  expect(JSON.stringify(quotation.content)).toContain('Day 5: ');
  expect(JSON.stringify(quotation.content)).not.toContain('Day 6: ');
  const { url } = await app.ok<{ url: string }>('get', `/me/trip-requests/${sent.id}/quotation/pdf`, user);
  const pdf = Buffer.from(await (await fetch(url)).arrayBuffer());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

  await app.ok('post', `/me/trip-requests/${sent.id}/quotation/accept`, user, { version, termsAccepted: true });
  await app.ok('post', `/me/trip-requests/${sent.id}/quotation/accept`, user, { version, termsAccepted: true }); // a second tap
  const trip = await app.ok<UserTripRequestDto>('get', `/me/trip-requests/${sent.id}`, user);
  expect(trip).toMatchObject({ status: 'accepted', booking: { status: 'awaiting_payment', paymentStatus: 'unpaid' } });
  expect(await app.db.booking.count({ where: { requestId: sent.id } })).toBe(1);
  expect((await app.ok<VendorRequestDto>('get', `/vendor/requests/${sent.id}`, vendor)).invitationStatus).toBe(
    'selected',
  );
  expect((await app.ok<VendorRequestDto>('get', `/vendor/requests/${sent.id}`, other)).invitationStatus).toBe(
    'not_selected',
  );
  expect((await app.ok<{ items: unknown[] }>('get', '/chats', user)).items).toHaveLength(0);

  const bookingId = trip.booking!.id;
  await app.ok('post', `/admin/bookings/${bookingId}/payments`, admin, {
    amount: 1_000_000,
    kind: 'advance',
    note: 'First part',
  });
  await app
    .call('post', `/admin/bookings/${bookingId}/payments`, admin, {
      amount: 9_000_000,
      kind: 'advance',
      note: 'Too much',
    })
    .expect(400);
  const paid = await app.ok<{ paymentStatus: string; status: string; chatId: string }>(
    'post',
    `/admin/bookings/${bookingId}/payments`,
    admin,
    { amount: 2_300_000, kind: 'full', note: 'Rest' },
  );
  expect(paid).toMatchObject({ paymentStatus: 'paid', status: 'confirmed' });
  for (const who of [user, vendor])
    expect((await app.ok<{ items: unknown[] }>('get', '/chats', who)).items).toHaveLength(1);

  await app.ok('post', `/vendor/bookings/${bookingId}/itinerary-items`, vendor, {
    startsAt: trip.departAt,
    title: 'Pick-up',
    details: 'White car. Call 98450 12399',
    kind: 'transfer',
  });
  const booking = await app.ok<{ itinerary: { title: string; details: string }[] }>(
    'get',
    `/me/bookings/${bookingId}`,
    user,
  );
  expect(booking.itinerary).toEqual([
    expect.objectContaining({ title: 'Pick-up', details: 'White car. Call [hidden]' }),
  ]);
  const { items } = await app.ok<{ items: { kind: string }[] }>('get', `/chats/${paid.chatId}/messages`, user);
  expect(items.map((m) => m.kind)).toEqual(['itinerary', 'system']);
});
