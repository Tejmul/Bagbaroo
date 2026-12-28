import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { DAY } from '../common/time/time.js';

/**
 * Fills the demo with trips at every stage, by doing what three people would do: it signs in as the demo traveller,
 * the demo trip partner and the admin (POST /auth/demo) and uses the same API as the website.
 * Needs the backend running with DEMO_LOGIN=true. Safe to run again: it adds only the stages that are missing,
 * for example after a quotation has expired.
 */
process.on('uncaughtException', (e) => {
  console.error(`\n${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});

const API = `${process.env.DEMO_API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`}/api/v1`;

type Role = 'user' | 'vendor' | 'admin';
interface Who {
  token: string;
}
interface Content {
  sections: { kind: string; rows?: { label: string; amount: number }[] }[];
}
interface Trip {
  id: string;
  status: string;
  destination: { name: string } | null;
  booking: { id: string; status: string } | null;
  quotation: { total: { amount: number } } | null;
}

async function call<T = unknown>(method: string, path: string, who?: Who, body?: unknown): Promise<T> {
  for (;;) {
    const res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(who && { Authorization: `Bearer ${who.token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => {
      throw new Error(`The backend is not answering at ${API}. Start it with "pnpm dev" and run this again.`);
    });
    // The website's own limits apply to this script too; it waits like anybody else.
    if (res.status === 429) {
      await new Promise((done) => setTimeout(done, (Number(res.headers.get('retry-after')) || 5) * 1000));
      continue;
    }
    const text = await res.text();
    if (res.status === 404 && path === '/auth/demo')
      throw new Error(
        'Demo sign-in is off or the sample vendors are missing. Set DEMO_LOGIN=true in .env, run "pnpm seed", restart "pnpm dev".',
      );
    if (!res.ok) throw new Error(`${method} ${path} answered ${res.status}: ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : undefined) as T;
  }
}
const signIn = async (as: Role): Promise<Who> => ({
  token: (await call<{ accessToken: string }>('POST', '/auth/demo', undefined, { as })).accessToken,
});

/** 10:30 in India, that many days from now. */
const departure = (days: number) =>
  new Date(Math.floor((Date.now() + days * DAY) / DAY) * DAY + 5 * 3_600_000).toISOString();
const FAMILY = [
  { fullName: 'Priya Nair', phone: '+919812300001', age: 36, gender: 'female' },
  { fullName: 'Arun Nair', phone: '+919812300002', age: 38, gender: 'male' },
  { fullName: 'Meera Nair', age: 7, gender: 'female' },
];
const withCost = (c: Content, rows: [string, number][]): Content => ({
  sections: c.sections.map((s) =>
    s.kind === 'cost' ? { ...s, rows: rows.map(([label, rupees]) => ({ label, amount: rupees * 100 })) } : s,
  ),
});

const user = await signIn('user');
const vendor = await signIn('vendor');
const admin = await signIn('admin');

const places = (await call<{ items: { id: string; slug: string }[] }>('GET', '/public/destinations')).items;
const place = (slug: string) => {
  const found = places.find((p) => p.slug === slug);
  if (!found) throw new Error(`The sample destination "${slug}" is missing. Run "pnpm seed" first.`);
  return found.id;
};

async function draft(slug: string, days: number, nights: number) {
  const { id } = await call<Trip>('POST', '/me/trip-requests', user, { destinationId: place(slug) });
  await call('PATCH', `/me/trip-requests/${id}`, user, {
    departAt: departure(days),
    departureCity: 'Mumbai',
    nights,
    starRating: 4,
  });
  return id;
}
async function sent(slug: string, days: number, nights: number, plan: object) {
  const id = await draft(slug, days, nights);
  await call('PATCH', `/me/trip-requests/${id}`, user, {
    meals: ['breakfast', 'dinner'],
    groupType: 'family',
    adults: 2,
    children: 1,
    infants: 0,
    rooms: 1,
  });
  await call('PUT', `/me/trip-requests/${id}/travellers`, user, { travellers: FAMILY });
  await call('POST', `/me/trip-requests/${id}/submit`, user, plan);
  return id;
}
async function quoted(id: string, rows: [string, number][]) {
  const q = await call<{ content: Content }>('GET', `/vendor/requests/${id}/quotation`, vendor);
  await call('PUT', `/vendor/requests/${id}/quotation`, vendor, {
    content: withCost(q.content, rows),
    currency: 'INR',
    notesToAdmin: 'Rates held for 48 hours. A sea-view room is possible for a little more.',
    attachmentFileIds: [],
  });
  await call('POST', `/vendor/requests/${id}/quotation/send`, vendor);
}
async function finalised(id: string, rows: [string, number][]) {
  const { items } = await call<{ items: { id: string }[] }>(
    'GET',
    `/admin/trip-requests/${id}/vendor-quotations`,
    admin,
  );
  const q = await call<{ content: Content; terms: object }>(
    'POST',
    `/admin/trip-requests/${id}/final-quotation`,
    admin,
    { sourceVendorQuotationId: items[0]!.id },
  );
  await call('PUT', `/admin/trip-requests/${id}/final-quotation`, admin, {
    content: withCost(q.content, rows),
    terms: q.terms,
    validUntil: null,
  });
  return call<{ version: number }>('POST', `/admin/trip-requests/${id}/final-quotation/send`, admin, {});
}
async function accepted(id: string, version: number) {
  await call('POST', `/me/trip-requests/${id}/quotation/accept`, user, { version, termsAccepted: true });
  return call<Trip>('GET', `/me/trip-requests/${id}`, user);
}

const BASIC = { planType: 'basic' };
/** The costs have to agree with the trip's nights and with what the package leaves out (entry tickets). */
const costs = (nights: number, hotel: number, car: number, guide: number): [string, number][] => [
  [`Hotel, ${nights} nights with breakfast and dinner`, nights * hotel],
  ['Private car and driver', car],
  ['Local guide', guide],
];
const vendorRows = (nights: number) => costs(nights, 11_600, 14_000, 6_000);
const finalRows = (nights: number): [string, number][] => [
  ...costs(nights, 12_800, 16_000, 7_000),
  ['Planning and support', 5_000],
];

/** Each stage of a trip, with who has to act there. */
const STAGES: { name: string; has: (t: Trip) => boolean; make: () => Promise<unknown> }[] = [
  {
    name: 'a draft the traveller has not finished (Bali)',
    has: (t) => t.status === 'draft',
    make: () => draft('bali', 60, 6),
  },
  {
    name: 'a request waiting for the trip partner to quote (Kerala, with a wish list)',
    has: (t) => t.status === 'open_for_quotes',
    make: () =>
      sent('kerala', 45, 5, {
        planType: 'specification',
        specificationMessage:
          'We would like two nights on a houseboat and a cooking class for our daughter. Vegetarian meals please. You can reach me on 98123 00001.',
      }),
  },
  {
    name: 'a vendor quotation for the admin to finalise (Goa)',
    has: (t) => t.status === 'quotes_received',
    make: async () => quoted(await sent('goa', 40, 5, BASIC), vendorRows(5)),
  },
  {
    name: 'a quotation for the traveller to decide on (Bali)',
    has: (t) => t.status === 'quotation_sent',
    make: async () => {
      const id = await sent('bali', 75, 6, BASIC);
      await quoted(id, vendorRows(6));
      await finalised(id, finalRows(6));
    },
  },
  {
    name: 'an accepted quotation, waiting for the admin to record the payment (Kerala)',
    has: (t) => t.booking?.status === 'awaiting_payment',
    make: async () => {
      const id = await sent('kerala', 90, 5, BASIC);
      await quoted(id, vendorRows(5));
      await accepted(id, (await finalised(id, finalRows(5))).version);
    },
  },
  {
    name: 'a confirmed trip with its chat and itinerary (Goa)',
    has: (t) => t.booking?.status === 'confirmed' || t.booking?.status === 'in_progress',
    make: async () => {
      const days = 30;
      const id = await sent('goa', days, 5, {
        planType: 'specification',
        specificationMessage: 'A quiet hotel in the south, and one day of sightseeing in Old Goa.',
      });
      await quoted(id, vendorRows(5));
      const trip = await accepted(id, (await finalised(id, finalRows(5))).version);
      const booking = trip.booking!.id;
      const { chatId } = await call<{ chatId: string }>('POST', `/admin/bookings/${booking}/payments`, admin, {
        amount: trip.quotation!.total.amount,
        kind: 'full',
        note: 'Bank transfer',
      });
      const at = (day: number, hour: number) =>
        new Date(new Date(departure(days + day)).getTime() + (hour - 10.5) * 3_600_000).toISOString();
      for (const item of [
        {
          startsAt: at(0, 12),
          title: 'Airport pick-up, Dabolim',
          details: 'A driver waits at the arrivals gate with your name on a sign.',
          kind: 'transfer',
        },
        {
          startsAt: at(0, 14),
          title: 'Check in, Palolem',
          details: 'Sea-facing room, breakfast and dinner included.',
          kind: 'stay',
        },
        {
          startsAt: at(2, 9),
          title: 'Old Goa and Panjim with a guide',
          details: 'Basilica of Bom Jesus, Se Cathedral, lunch in Fontainhas.',
          kind: 'activity',
        },
        { startsAt: at(5, 11), title: 'Drive to the airport', details: '', kind: 'transfer' },
      ])
        await call('POST', `/vendor/bookings/${booking}/itinerary-items`, vendor, item);
      const say = (who: Who, body: string) =>
        call('POST', `/chats/${chatId}/messages`, who, { body, clientId: randomUUID() });
      await say(admin, 'Welcome, Priya. Your trip is confirmed, and your trip partner in Goa is here with us.');
      await say(vendor, 'Hello! The itinerary is pinned above. Your driver will be at the arrivals gate.');
      await say(user, 'Thank you. We land at noon. In case of delay, call me on 98123 00001.');
      await say(admin, 'Noted. Contact details stay with us; just write here and we pass everything on.');
    },
  },
];

await call('PATCH', '/me', user, { displayName: 'Priya Nair' });
const have = (await call<{ items: Trip[] }>('GET', '/me/trip-requests', user)).items;
for (const stage of STAGES) {
  if (have.some(stage.has)) {
    console.log(`  there already: ${stage.name}`);
    continue;
  }
  await stage.make();
  console.log(`  added: ${stage.name}`);
}
console.log('\nThe demo is ready. Open the website at /demo and choose who to be.');
