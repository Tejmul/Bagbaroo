import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { QuotationContent } from '../../src/common/rich-text/content.js';
import { EmailProvider } from '../../src/integrations/email/email.provider.js';
import type { FakeEmail } from '../../src/integrations/email/fake-email.js';
import { TestApp, type Person, type VendorPerson } from '../helpers/app.js';
import { pdfText } from '../helpers/pdf.js';
import { adminSends, bookedTrip, catalogue, sentTrip, TRAVELLERS, vendorQuotes } from '../helpers/trips.js';

let app: TestApp;
let admin: Person;
let user: Person & { phone: string; name: string };
let vendor: VendorPerson;
let other: VendorPerson;
let goa: string;
let trip: { requestId: string; bookingId: string; chatId: string };
let open: string;
let sent: string;
beforeAll(async () => {
  app = await TestApp.start();
  admin = await app.admin();
  goa = (await catalogue(app)).destination.id;
  user = await app.user('+919876500011', 'Meera Krishnamurthy');
  vendor = await app.vendor('Sea Breeze Holidays', [goa]);
  other = await app.vendor('Coconut Trail Tours', [goa]);
  trip = await bookedTrip(app, { user, vendor, admin }, goa);
  open = (
    await sentTrip(app, user, goa, {
      planType: 'specification',
      specificationMessage: 'Please call me on 98765 00011 or meera@example.com, see www.meera.in',
    })
  ).id;
  sent = (await sentTrip(app, user, goa)).id;
  await vendorQuotes(app, vendor, sent);
  await vendorQuotes(app, other, sent, 2_700_000);
  await adminSends(app, admin, sent);
  for (const [who, body] of [
    [user, 'My number is +91 98765 00011, mail meera@example.com or http://meera.in'],
    [vendor, 'Write to hello@seabreezeholidays.example or call 97123 45678'],
  ] as const)
    await app.ok('post', `/chats/${trip.chatId}/messages`, who, { body, clientId: randomUUID() });
  await app.ok('post', `/vendor/bookings/${trip.bookingId}/itinerary-items`, vendor, {
    startsAt: new Date(Date.now() + 31 * 86_400_000).toISOString(),
    title: 'Pick-up by hello@seabreezeholidays.example',
    details: 'Call 97123 45678',
    kind: 'transfer',
  });
});
afterAll(() => app.stop());
beforeEach(() => app.resetLimits());

const digits = (s: string) => s.replace(/\D/g, '').slice(-10);
/** Reads every answer as plain text, so a leak anywhere in it is found, whatever the field is called. */
async function collect(who: Person, paths: string[]) {
  const pages = await Promise.all(paths.map(async (p) => `${p}\n${(await app.call('get', p, who).expect(200)).text}`));
  return pages;
}
function expectNone(pages: string[], secrets: Record<string, string>) {
  for (const page of pages)
    for (const [what, secret] of Object.entries(secrets))
      expect(page.toLowerCase().includes(secret.toLowerCase()), `${what} in ${page.split('\n')[0]}`).toBe(false);
}

const vendorIdentity = (v: VendorPerson) => ({
  company: v.companyName,
  contact: v.contactPerson,
  email: v.email,
  phone: digits(v.contactPhone),
  vendorId: v.vendorId,
  profileId: v.id,
});

it('1. a vendor can read everything it has and never learns who is travelling', async () => {
  const secrets: Record<string, string> = {
    userId: user.id,
    userName: user.name,
    userPhone: digits(user.phone),
    typedEmail: 'meera@example.com',
    typedSite: 'meera.in',
    surname: 'Krishnamurthy',
  };
  for (const t of TRAVELLERS) if (t.phone) secrets[t.fullName] = digits(t.phone);
  for (const v of [vendor, other]) {
    const won =
      v === vendor
        ? [
            '/vendor/bookings',
            `/vendor/bookings/${trip.bookingId}`,
            '/chats',
            `/chats/${trip.chatId}`,
            `/chats/${trip.chatId}/messages`,
          ]
        : [];
    const pages = await collect(v, [
      '/vendor/profile',
      '/vendor/requests',
      ...[open, sent, trip.requestId].flatMap((id) => [`/vendor/requests/${id}`, `/vendor/requests/${id}/quotation`]),
      '/notifications',
      ...won,
    ]);
    expectNone(pages, secrets);
    expectNone(pages, { finalPrice: '3300000' });
    const rival = v === vendor ? other : vendor;
    expectNone(pages, {
      rival: rival.companyName,
      rivalId: rival.vendorId,
      rivalPrice: v === vendor ? '2700000' : '2900000',
    });
  }
});

it('2. a user can read everything they have and never learns who the vendor is', async () => {
  const pages = await collect(user, [
    '/me',
    '/me/trip-requests',
    ...[open, sent, trip.requestId].map((id) => `/me/trip-requests/${id}`),
    `/me/trip-requests/${sent}/quotation`,
    `/me/trip-requests/${trip.requestId}/quotation`,
    '/me/bookings',
    `/me/bookings/${trip.bookingId}`,
    '/chats',
    `/chats/${trip.chatId}`,
    `/chats/${trip.chatId}/messages`,
    '/notifications',
  ]);
  for (const v of [vendor, other]) expectNone(pages, vendorIdentity(v));
  expectNone(pages, { vendorPrice: '2900000', otherVendorPrice: '2700000', typedPhone: '97123' });
});

it('3 and 4. quotations stay with their owner', async () => {
  const mine = await app.ok<{ total: { amount: number } }>('get', `/vendor/requests/${sent}/quotation`, other);
  expect(mine.total.amount).toBe(2_700_000); // "my quotation for this request", never the rival's
  const stranger = await app.vendor('Nobody Asked');
  await app.call('get', `/vendor/requests/${sent}/quotation`, stranger).expect(404);
  for (const path of [
    `/me/trip-requests/${sent}/quotation`,
    `/admin/trip-requests/${sent}/final-quotation`,
    `/admin/trip-requests/${sent}/vendor-quotations`,
  ])
    await app.call('get', path, vendor).expect(403);
});

describe('5. contact details in the chat', () => {
  type Message = { body: string; bodyOriginal?: string; senderAlias: string; senderName?: string; wasMasked: boolean };
  const last = async (who: Person) =>
    (await app.ok<{ items: Message[] }>('get', `/chats/${trip.chatId}/messages`, who)).items.find((m) =>
      m.body.startsWith('My number'),
    )!;
  it('are hidden from the other side and kept for the admin', async () => {
    const seen = await last(vendor);
    expect(seen).toMatchObject({
      body: 'My number is [hidden], mail [hidden] or [hidden]',
      senderAlias: 'Traveller',
      wasMasked: true,
    });
    expect(seen.bodyOriginal).toBeUndefined();
    expect(seen.senderName).toBeUndefined();
    expect(await last(admin)).toMatchObject({
      bodyOriginal: 'My number is +91 98765 00011, mail meera@example.com or http://meera.in',
      senderName: user.name,
    });
    const { items } = await app.ok<{ items: { text: string }[] }>('get', '/admin/chat-alerts', admin);
    expect(items.some((a) => a.text.includes('98765 00011'))).toBe(true);
  });
  it('are hidden in live messages too, and each person gets their own version', async () => {
    const connect = async (who: Person) => {
      const s: Socket = io(`http://localhost:${app.port}/chat`, {
        auth: { token: who.token },
        transports: ['websocket'],
      });
      await new Promise((ok, no) => s.once('connect', () => ok(0)).once('connect_error', no));
      return s;
    };
    const [u, v, a] = (await Promise.all([user, vendor, admin].map(connect))) as [Socket, Socket, Socket];
    const stranger = await connect(other);
    const heard: unknown[] = [];
    stranger.onAny((...args) => heard.push(args));
    const next = (s: Socket) => new Promise<Message>((ok) => s.once('message:new', ok));
    const waiting = [next(v), next(a)];
    const clientId = randomUUID();
    const ack = await new Promise<{ ok: boolean }>((ok) =>
      u.emit('message:send', { chatId: trip.chatId, body: 'Ring 9876500011', clientId }, ok),
    );
    expect(ack.ok).toBe(true);
    const [toVendor, toAdmin] = (await Promise.all(waiting)) as [Message, Message];
    expect(toVendor.body).toBe('Ring [hidden]');
    expect(JSON.stringify(toVendor)).not.toMatch(/9876500011|Meera|bodyOriginal/);
    expect(toAdmin.bodyOriginal).toBe('Ring 9876500011');
    const refused = await new Promise<{ ok: boolean }>((ok) =>
      stranger.emit('message:send', { chatId: trip.chatId, body: 'Let me in', clientId: randomUUID() }, ok),
    );
    expect(refused).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(heard).toEqual([]);
    for (const s of [u, v, a, stranger]) s.close();
  });
});

describe('6. the quotation PDF', () => {
  it('contains the trip and no trace of the vendor', async () => {
    const { url } = await app.ok<{ url: string }>('get', `/me/trip-requests/${sent}/quotation/pdf`, user);
    const text = await pdfText(new Uint8Array(await (await fetch(url)).arrayBuffer()));
    expect(text).toContain('Goa');
    expect(text.replace(/\s/g, '')).toContain('₹33,000');
    for (const v of [vendor, other]) expectNone([text], vendorIdentity(v));
  });
  it('is held back until the admin confirms, when vendor details are found', async () => {
    const { id } = await sentTrip(app, user, goa);
    await vendorQuotes(app, vendor, id);
    const { items } = await app.ok<{ items: { id: string }[] }>(
      'get',
      `/admin/trip-requests/${id}/vendor-quotations`,
      admin,
    );
    const q = await app.ok<{ content: QuotationContent; terms: object }>(
      'post',
      `/admin/trip-requests/${id}/final-quotation`,
      admin,
      { sourceVendorQuotationId: items[0]!.id },
    );
    const content = {
      sections: q.content.sections.map((s) =>
        s.kind === 'cost'
          ? {
              ...s,
              rows: [
                {
                  label: `Hotel by SEA  breeze holidays, ${vendor.contactPhone.slice(3, 8)} ${vendor.contactPhone.slice(8)}`,
                  amount: 100_000,
                },
              ],
            }
          : s,
      ),
    };
    await app.ok('put', `/admin/trip-requests/${id}/final-quotation`, admin, {
      content,
      terms: q.terms,
      validUntil: null,
    });
    const res = await app.call('post', `/admin/trip-requests/${id}/final-quotation/send`, admin, {}).expect(409);
    expect(res.body.error).toMatchObject({
      code: 'VENDOR_DETAILS_FOUND',
      fields: { found: expect.stringContaining('Sea Breeze Holidays') },
    });
    expect(res.body.error.fields.found).toContain(vendor.contactPhone);
    expect((await app.db.tripRequest.findUniqueOrThrow({ where: { id } })).status).toBe('quotes_received');
    await app
      .call('post', `/admin/trip-requests/${id}/final-quotation/send`, admin, { confirmVendorIdentifiers: true })
      .expect(200);
  });
});

it('emails to vendors never name the traveller', () => {
  const emails = app.nest.get<EmailProvider, FakeEmail>(EmailProvider).sent;
  const toVendors = emails.filter((e) => [vendor.email, other.email].includes(e.to));
  expect(toVendors.length).toBeGreaterThan(3);
  expectNone(
    toVendors.map((e) => `email\n${JSON.stringify(e)}`),
    { name: user.name, surname: 'Krishnamurthy', phone: digits(user.phone), id: user.id },
  );
});
