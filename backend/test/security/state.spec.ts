import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { QuotationsService } from '../../src/modules/quotations/quotations.service.js';
import { TripRequestsService } from '../../src/modules/trip-requests/trip-requests.service.js';
import { TestApp, type Person, type VendorPerson } from '../helpers/app.js';
import { adminSends, catalogue, departure, draftTrip, sentTrip, vendorQuotes, withCost } from '../helpers/trips.js';
import type { QuotationContent } from '../../src/common/rich-text/content.js';

let app: TestApp;
let admin: Person;
let user: Person;
let vendor: VendorPerson;
let goa: string;
beforeAll(async () => {
  app = await TestApp.start();
  admin = await app.admin();
  goa = (await catalogue(app)).destination.id;
  vendor = await app.vendor('State Check', [goa]);
});
afterAll(() => app.stop());
beforeEach(async () => {
  await app.resetLimits();
  user = await app.user();
});

async function quoted() {
  const { id } = await sentTrip(app, user, goa);
  await vendorQuotes(app, vendor, id);
  const { version } = await adminSends(app, admin, id);
  return { id, version };
}
const statusOf = async (id: string) => (await app.db.tripRequest.findUniqueOrThrow({ where: { id } })).status;

describe('decisions happen once', () => {
  it('ten accepts at the same moment make one booking', async () => {
    const { id, version } = await quoted();
    const all = await Promise.all(
      Array.from({ length: 10 }, () =>
        app.call('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true }),
      ),
    );
    expect(all.every((r) => r.status === 204)).toBe(true);
    expect(await app.db.booking.count({ where: { requestId: id } })).toBe(1);
  });
  it('accept and decline at the same moment leave one winner', async () => {
    const { id, version } = await quoted();
    const [a, d] = await Promise.all([
      app.call('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true }),
      app.call('post', `/me/trip-requests/${id}/quotation/decline`, user, { version }),
    ]);
    expect([a.status, d.status].sort()).toEqual([204, 409]);
    expect(await app.db.booking.count({ where: { requestId: id } })).toBe(a.status === 204 ? 1 : 0);
    expect(await statusOf(id)).toBe(a.status === 204 ? 'accepted' : 'declined');
  });
  it('two payments at the same moment cannot both count', async () => {
    const { id, version } = await quoted();
    await app.ok('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true });
    const { id: bookingId, amount } = await app.db.booking.findUniqueOrThrow({ where: { requestId: id } });
    const all = await Promise.all(
      [1, 2, 3].map(() =>
        app.call('post', `/admin/bookings/${bookingId}/payments`, admin, { amount, kind: 'full', note: '' }),
      ),
    );
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await app.db.payment.count({ where: { bookingId } })).toBe(1);
    expect(await app.db.chat.count({ where: { bookingId } })).toBe(1);
  });
  it('a request tapped twice is sent once', async () => {
    const { id } = await draftTrip(app, user, goa);
    const all = await Promise.all(
      [1, 2, 3].map(() => app.call('post', `/me/trip-requests/${id}/submit`, user, { planType: 'basic' })),
    );
    expect(all.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1);
    expect(all.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    expect(await app.db.vendorQuotation.count({ where: { requestId: id } })).toBe(1);
  });
});

describe('steps cannot be skipped', () => {
  it('nothing can be accepted before it is sent, without the terms, or in an old version', async () => {
    const { id } = await sentTrip(app, user, goa);
    const accept = (body: object) => app.call('post', `/me/trip-requests/${id}/quotation/accept`, user, body);
    await accept({ version: 1, termsAccepted: true }).expect(404);
    await vendorQuotes(app, vendor, id);
    await accept({ version: 1, termsAccepted: true }).expect(404); // a vendor quotation is not a quotation
    await adminSends(app, admin, id);
    await accept({ version: 1, termsAccepted: false }).expect(400);
    await accept({ version: 1 }).expect(400);
    await app.ok('post', `/admin/trip-requests/${id}/final-quotation/revise`, admin);
    await app.ok('post', `/admin/trip-requests/${id}/final-quotation/send`, admin, {});
    const old = await accept({ version: 1, termsAccepted: true }).expect(409);
    expect(old.body.error.code).toBe('STALE_VERSION');
    await accept({ version: 2, termsAccepted: true }).expect(204);
  });
  it('an expired quotation cannot be accepted, and the job marks it once', async () => {
    const { id, version } = await quoted();
    await app.db.finalQuotation.updateMany({
      where: { requestId: id },
      data: { validUntil: new Date(Date.now() - 1000) },
    });
    const res = await app
      .call('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true })
      .expect(409);
    expect(res.body.error.code).toBe('QUOTATION_EXPIRED');
    for (let i = 0; i < 2; i++) await app.nest.get(QuotationsService, { strict: false }).expireOverdue(new Date());
    expect(await statusOf(id)).toBe('expired');
    expect(await app.db.notification.count({ where: { profileId: user.id, type: 'quotation.expired' } })).toBe(1);
  });
  it('a sent request can no longer be edited', async () => {
    const { id } = await sentTrip(app, user, goa);
    await app.call('patch', `/me/trip-requests/${id}`, user, { nights: 1 }).expect(409);
    await app
      .call('put', `/me/trip-requests/${id}/travellers`, user, {
        travellers: [{ fullName: 'A B', phone: '+919845012345', age: 30, gender: 'male' }],
      })
      .expect(409);
  });
  it('a vendor cannot change a quotation once the admin is finalising it', async () => {
    const { id } = await sentTrip(app, user, goa);
    await vendorQuotes(app, vendor, id);
    const { items } = await app.ok<{ items: { id: string; content: QuotationContent }[] }>(
      'get',
      `/admin/trip-requests/${id}/vendor-quotations`,
      admin,
    );
    await app.ok('post', `/admin/trip-requests/${id}/final-quotation`, admin, {
      sourceVendorQuotationId: items[0]!.id,
    });
    await app
      .call('put', `/vendor/requests/${id}/quotation`, vendor, {
        content: withCost(items[0]!.content, 1),
        currency: 'INR',
        notesToAdmin: '',
        attachmentFileIds: [],
      })
      .expect(409);
  });
  it('a vendor cannot add or remove template sections', async () => {
    const { id } = await sentTrip(app, user, goa);
    const { content } = await app.ok<{ content: QuotationContent }>('get', `/vendor/requests/${id}/quotation`, vendor);
    const fewer = { sections: content.sections.slice(1) };
    await app
      .call('put', `/vendor/requests/${id}/quotation`, vendor, {
        content: fewer,
        currency: 'INR',
        notesToAdmin: '',
        attachmentFileIds: [],
      })
      .expect(400);
  });
});

describe('the server decides', () => {
  it('a closed date is refused even if the calendar was ignored', async () => {
    const day = departure(45);
    await app.ok('put', `/admin/destinations/${goa}/blocked-dates`, admin, {
      block: [{ date: day.slice(0, 10), reason: 'Festival' }],
      unblock: [],
    });
    const { id } = await app.ok<{ id: string }>('post', '/me/trip-requests', user, { destinationId: goa });
    const res = await app.call('patch', `/me/trip-requests/${id}`, user, { departAt: day }).expect(409);
    expect(res.body.error.code).toBe('DATE_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('Festival');
    await app
      .call('patch', `/me/trip-requests/${id}`, user, { departAt: new Date(Date.now() + 3_600_000).toISOString() })
      .expect(409);
  });
  it('a date closed after it was chosen is caught when the request is sent', async () => {
    const { id } = await draftTrip(app, user, goa, 46);
    await app.ok('put', `/admin/destinations/${goa}/blocked-dates`, admin, {
      block: [{ date: departure(46).slice(0, 10) }],
      unblock: [],
    });
    const res = await app.call('post', `/me/trip-requests/${id}/submit`, user, { planType: 'basic' }).expect(409);
    expect(res.body.error.code).toBe('DATE_UNAVAILABLE');
  });
  it('travellers must match the numbers the price was based on', async () => {
    const { id } = await draftTrip(app, user, goa);
    await app.ok('patch', `/me/trip-requests/${id}`, user, { adults: 1 });
    await app.call('post', `/me/trip-requests/${id}/submit`, user, { planType: 'basic' }).expect(400);
  });
  it('a child needs an age and no phone; everyone else needs a phone', async () => {
    const { id } = await draftTrip(app, user, goa);
    const put = (t: object) =>
      app.call('put', `/me/trip-requests/${id}/travellers`, user, {
        travellers: [{ fullName: 'Lead Person', phone: '+919845012345', age: 40, gender: 'female' }, t],
      });
    await put({ fullName: 'No Phone', age: 12, gender: 'male' }).expect(400);
    await put({ fullName: 'Has Phone', age: 11, gender: 'male', phone: '+919845012347' }).expect(400);
    await put({ fullName: 'No Age', gender: 'male' }).expect(400);
    await put({ fullName: 'Fine Child', age: 11, gender: 'male' }).expect(200);
  });
  it('names, cities and phone numbers have to look like ones', async () => {
    const { id } = await draftTrip(app, user, goa);
    const city = (departureCity: string) => app.call('patch', `/me/trip-requests/${id}`, user, { departureCity });
    for (const bad of ['12345 @@@', '12345', '@@', '<b>Pune</b>']) await city(bad).expect(400);
    for (const good of ["St. John's", 'Washington, D.C.', 'पुणे', 'São Paulo']) await city(good).expect(200);
    const lead = (t: object) =>
      app.call('put', `/me/trip-requests/${id}/travellers`, user, {
        travellers: [{ fullName: 'Lead Person', phone: '+919845012345', age: 40, gender: 'female', ...t }],
      });
    for (const bad of ['12345', 'Asha 2', '@asha']) await lead({ fullName: bad }).expect(400);
    for (const good of ["Anne-Marie O'Neil", 'A. P. J. Abdul Kalam', 'आशा राव'])
      await lead({ fullName: good }).expect(200);
    // A real landline in India, but no SMS can reach it.
    for (const bad of ['+911234567890', '+912222222222']) {
      const res = await lead({ phone: bad }).expect(400);
      expect(res.body.error.fields['travellers.0.phone']).toContain('mobile');
    }
    await lead({ phone: '+447400123456' }).expect(200);
    await app.call('patch', '/me', user, { displayName: '12345' }).expect(400);
  });
  it('a family, friends or a couple are at least two', async () => {
    const { id } = await draftTrip(app, user, goa);
    const options = async (body: object) => {
      await app.ok('patch', `/me/trip-requests/${id}`, user, body);
      return app.call('get', `/me/trip-requests/${id}/plan-options`, user);
    };
    const alone = { adults: 1, children: 0, infants: 0 };
    for (const groupType of ['family', 'friends', 'couple'])
      expect((await options({ ...alone, groupType })).body.error.fields.adults, groupType).toMatch(/at least two/);
    expect((await options({ ...alone, groupType: 'family', children: 1 })).status).toBe(200);
    expect((await options({ ...alone, groupType: 'couple', children: 1 })).status).toBe(400);
    expect((await options({ ...alone, groupType: 'couple', adults: 2 })).status).toBe(200);
    expect((await options({ groupType: 'solo' })).status).toBe(200);
  });
  it('unpublished packages and hidden destinations cannot be chosen', async () => {
    const { destination, pack } = await catalogue(app, 'Hidden');
    await app.db.package.update({ where: { id: pack.id }, data: { status: 'draft' } });
    await app.call('post', '/me/trip-requests', user, { packageId: pack.id }).expect(400);
    await app.db.destination.update({ where: { id: destination.id }, data: { active: false } });
    await app.call('post', '/me/trip-requests', user, { destinationId: destination.id }).expect(400);
  });
  it('a new date makes an earlier quotation unusable', async () => {
    const { id, version } = await quoted();
    await app.ok('post', `/admin/trip-requests/${id}/date-change`, admin, {
      note: 'The hotel is full',
      proposedDates: [departure(50).slice(0, 10)],
    });
    await app
      .call('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true })
      .expect(409);
    await app.ok('post', `/me/trip-requests/${id}/date-change/confirm`, user, { departAt: departure(50) });
    await app
      .call('post', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true })
      .expect(404);
    expect(await statusOf(id)).toBe('changes_requested');
  });
  it('a deadline that passes without a quotation is noticed once', async () => {
    const { id } = await sentTrip(app, user, goa);
    await app.db.requestVendor.updateMany({
      where: { requestId: id },
      data: { respondBy: new Date(Date.now() - 1000) },
    });
    for (let i = 0; i < 2; i++) await app.nest.get(TripRequestsService, { strict: false }).closeUnanswered(new Date());
    expect(await statusOf(id)).toBe('no_quotes');
    expect((await app.ok<{ status: string }>('get', `/me/trip-requests/${id}`, user)).status).toBe('open_for_quotes'); // the traveller just sees that we are working on it
    await app
      .call('patch', `/admin/trip-requests/${id}/deadline`, admin, {
        respondBy: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(200);
    expect(await statusOf(id)).toBe('open_for_quotes');
  });
  it('one user can have at most ten open trips', async () => {
    for (let i = 0; i < 10; i++) await app.ok('post', '/me/trip-requests', user, {});
    await app.call('post', '/me/trip-requests', user, {}).expect(409);
  });
});
