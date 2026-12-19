import { DAY } from '../../src/common/time/time.js';
import type { QuotationContent } from '../../src/common/rich-text/content.js';
import { docFromLines, docFromList } from '../../src/common/rich-text/rich-text.js';
import type { UserTripRequestDto } from '../../src/modules/trip-requests/trip-requests.dto.js';
import type { Person, TestApp } from './app.js';

export const departure = (days = 30) =>
  new Date(Math.floor((Date.now() + days * DAY) / DAY) * DAY + 5 * 3_600_000).toISOString();
export const TRAVELLERS = [
  { fullName: 'Meera Krishnamurthy', phone: '+919845012345', age: 34, gender: 'female' },
  { fullName: 'Arjun Krishnamurthy', phone: '+919845012346', age: 36, gender: 'male' },
  { fullName: 'Tara Krishnamurthy', age: 7, gender: 'female' },
];
const doc = (v: unknown) => v as object;

export async function catalogue(app: TestApp, name = 'Goa') {
  const destination = await app.db.destination.create({
    data: {
      slug: `${name.toLowerCase()}-${Date.now()}`,
      name,
      country: 'India',
      scope: 'domestic',
      timezone: 'Asia/Kolkata',
      summary: 'Sea.',
    },
  });
  const pack = await app.db.package.create({
    data: {
      slug: `pack-${destination.slug}`,
      destinationId: destination.id,
      title: `${name} week`,
      summary: '',
      places: ['Baga', 'Palolem'],
      status: 'published',
      imageFileIds: [],
      itinerary: doc(docFromLines('Day 1: the beach.')),
      inclusions: doc(docFromList('Hotel')),
      exclusions: doc(docFromList('Flights')),
      rateAdultNight3Star: 200_000,
      rateAdultNight4Star: 300_000,
      rateAdultNight5Star: 600_000,
      rateChildNight: 100_000,
      rateBreakfast: 20_000,
      rateLunch: 30_000,
      rateDinner: 40_000,
    },
  });
  return { destination, pack };
}

export async function draftTrip(
  app: TestApp,
  user: Person,
  destinationId: string,
  days?: number,
): Promise<UserTripRequestDto> {
  const { id } = await app.ok<UserTripRequestDto>('post', '/me/trip-requests', user, { destinationId });
  await app.ok('patch', `/me/trip-requests/${id}`, user, {
    departAt: departure(days),
    departureCity: 'Pune',
    nights: 4,
    starRating: 4,
    meals: ['breakfast'],
    groupType: 'family',
    adults: 2,
    children: 1,
    infants: 0,
    rooms: 1,
  });
  return app.ok('put', `/me/trip-requests/${id}/travellers`, user, { travellers: TRAVELLERS });
}
export async function sentTrip(
  app: TestApp,
  user: Person,
  destinationId: string,
  body: object = { planType: 'basic' },
  days?: number,
) {
  const { id } = await draftTrip(app, user, destinationId, days);
  return app.ok<UserTripRequestDto>('post', `/me/trip-requests/${id}/submit`, user, body);
}
export async function vendorQuotes(app: TestApp, vendor: Person, requestId: string, amount = 2_900_000) {
  const q = await app.ok<{ content: QuotationContent }>('get', `/vendor/requests/${requestId}/quotation`, vendor);
  await app.ok('put', `/vendor/requests/${requestId}/quotation`, vendor, {
    content: withCost(q.content, amount),
    currency: 'INR',
    notesToAdmin: 'Best price',
    attachmentFileIds: [],
  });
  return app.ok('post', `/vendor/requests/${requestId}/quotation/send`, vendor);
}
export const withCost = (c: QuotationContent, amount: number): QuotationContent => ({
  sections: c.sections.map((s) => (s.kind === 'cost' ? { ...s, rows: [{ label: 'Everything', amount }] } : s)),
});

/** The admin takes the first vendor quotation, raises the price and sends it. */
export async function adminSends(app: TestApp, admin: Person, requestId: string, amount = 3_300_000) {
  const { items } = await app.ok<{ items: { id: string }[] }>(
    'get',
    `/admin/trip-requests/${requestId}/vendor-quotations`,
    admin,
  );
  const q = await app.ok<{ content: QuotationContent; terms: object }>(
    'post',
    `/admin/trip-requests/${requestId}/final-quotation`,
    admin,
    { sourceVendorQuotationId: items[0]!.id },
  );
  await app.ok('put', `/admin/trip-requests/${requestId}/final-quotation`, admin, {
    content: withCost(q.content, amount),
    terms: q.terms,
    validUntil: null,
  });
  return app.ok<{ version: number }>('post', `/admin/trip-requests/${requestId}/final-quotation/send`, admin, {});
}
/** All the way to a confirmed booking with an open chat. */
export async function bookedTrip(
  app: TestApp,
  people: { user: Person; vendor: Person; admin: Person },
  destinationId: string,
  days?: number,
) {
  const { id: requestId } = await sentTrip(app, people.user, destinationId, undefined, days);
  await vendorQuotes(app, people.vendor, requestId);
  const { version } = await adminSends(app, people.admin, requestId);
  await app.ok('post', `/me/trip-requests/${requestId}/quotation/accept`, people.user, {
    version,
    termsAccepted: true,
  });
  const trip = await app.ok<UserTripRequestDto>('get', `/me/trip-requests/${requestId}`, people.user);
  const bookingId = trip.booking!.id;
  const booking = await app.ok<{ chatId: string }>('post', `/admin/bookings/${bookingId}/payments`, people.admin, {
    amount: 3_300_000,
    kind: 'full',
    note: 'Bank transfer',
  });
  return { requestId, bookingId, chatId: booking.chatId };
}
