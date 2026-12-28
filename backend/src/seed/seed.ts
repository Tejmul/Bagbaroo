import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { assertStrongPassword, hashPassword } from '../common/crypto/passwords.js';
import type { TemplateSection } from '../common/rich-text/content.js';
import { docFromLines, docFromList } from '../common/rich-text/rich-text.js';
import { DAY } from '../common/time/time.js';
import { parseEnv } from '../config/env.js';
import { PrismaClient, type Prisma } from '../generated/prisma/client.js';
import { LocalStorage } from '../integrations/storage/local-storage.js';
import { newTotp } from '../modules/auth/auth.service.js';
import { PICTURE_NAMES, samplePicture } from './pictures.js';

/**
 * Safe to run again: it adds only what is missing.
 * Always: the admin, the quotation template, the policies. Outside production, and on a test server: a sample
 * catalogue and two vendors.
 */
const env = parseEnv(process.env);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
const json = (v: unknown) => v as Prisma.InputJsonValue;
const rupees = (n: number) => n * 100;

async function saveOnce(file: string, lines: string[]) {
  await mkdir('.data', { recursive: true });
  await writeFile(`.data/${file}`, `${lines.join('\n')}\n`, { mode: 0o600 });
  console.log(`Wrote .data/${file}. Keep it private; delete it once you have what you need.`);
}

async function admin() {
  if (await db.profile.findFirst({ where: { role: 'admin' } })) return;
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password || password.length < 10)
    throw new Error('Set ADMIN_INITIAL_PASSWORD (10 characters or more) for the first run.');
  assertStrongPassword(password, env.ADMIN_EMAIL);
  const totp = newTotp(env.ADMIN_EMAIL, env);
  await db.profile.create({
    data: {
      role: 'admin',
      email: env.ADMIN_EMAIL.toLowerCase(),
      displayName: 'Admin',
      credential: {
        create: {
          passwordHash: await hashPassword(password),
          totpSecretEnc: totp.secretEnc,
          recoveryCodeHashes: totp.recoveryHashes,
        },
      },
    },
  });
  await saveOnce('admin-setup.txt', [
    `Email: ${env.ADMIN_EMAIL}`,
    'Password: the value of ADMIN_INITIAL_PASSWORD in .env (remove it from there now)',
    '',
    'Add this to an authenticator app:',
    `  Secret: ${totp.secret}`,
    `  Link:   ${totp.uri}`,
    '',
    'Recovery codes, each works once:',
    ...totp.recoveryCodes.map((c) => `  ${c}`),
  ]);
}

async function template() {
  const sections: TemplateSection[] = [
    { key: 'summary', title: 'Trip summary', kind: 'auto' },
    { key: 'plan', title: 'Places and day-by-day plan', kind: 'rich_text' },
    { key: 'included', title: 'What is included', kind: 'rich_text' },
    { key: 'excluded', title: 'What is not included', kind: 'rich_text' },
    { key: 'cost', title: 'Cost', kind: 'cost' },
  ];
  await db.quotationTemplate.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      header: json(docFromLines(env.BUSINESS_NAME, 'Replace this with your address and contact details.')),
      footer: json(docFromLines('Thank you for planning your trip with us.')),
      sections: json(sections),
      defaultTerms: json(
        docFromList(
          'The price is for the people, dates and hotel category shown above.',
          'Rooms and activities are booked only after payment is received.',
          'Changes after payment may change the price.',
        ),
      ),
    },
  });
}

async function policies() {
  const draft = 'Draft text. Replace it with your own before launch.';
  const texts = {
    terms: [
      draft,
      'You pay us for the trip you accept. We arrange hotels, transport and activities with our trip partners on your behalf.',
      'Travel dates are a request until we confirm them. If a date does not work we ask you to choose another.',
      'All contact with the trip partner goes through this website.',
    ],
    privacy: [
      draft,
      'We ask for the names, ages and phone numbers of the people travelling so that we can arrange the trip.',
      'Trip partners see the trip details but never your name or phone number.',
      'You can ask us to erase your personal details.',
    ],
    cancellation: [
      draft,
      'You can cancel a request free of charge until you accept a quotation.',
      'After that, message us. What we can refund depends on what has already been booked.',
    ],
  };
  for (const [kind, lines] of Object.entries(texts))
    await db.setting.upsert({
      where: { key: `policy_${kind}` },
      update: {},
      create: { key: `policy_${kind}`, value: json(docFromLines(...lines)) },
    });
}

async function samples() {
  if (await db.destination.count()) return;
  const storage = new LocalStorage(env.LOCAL_STORAGE_DIR, env.LOCAL_STORAGE_PORT, env.FRONTEND_ORIGINS);
  const pictures: Record<string, string> = {};
  for (const name of PICTURE_NAMES) {
    const body = await samplePicture(name);
    const storageKey = `public/${randomUUID()}`;
    await storage.put(storageKey, body, 'image/webp', true);
    pictures[name] = (
      await db.file.create({
        data: {
          purpose: 'catalogue_image',
          storageKey,
          contentType: 'image/webp',
          size: body.length,
          status: 'ready',
          public: true,
        },
      })
    ).id;
  }
  const place = (
    slug: string,
    name: string,
    country: string,
    scope: 'domestic' | 'international',
    timezone: string,
    summary: string,
  ) => db.destination.create({ data: { slug, name, country, scope, timezone, summary, imageFileId: pictures[slug] } });
  const goa = await place(
    'goa',
    'Goa',
    'India',
    'domestic',
    'Asia/Kolkata',
    'Beaches, old Portuguese streets and slow evenings by the water.',
  );
  const kerala = await place(
    'kerala',
    'Kerala',
    'India',
    'domestic',
    'Asia/Kolkata',
    'Backwaters, tea hills and houseboats.',
  );
  const bali = await place(
    'bali',
    'Bali',
    'Indonesia',
    'international',
    'Asia/Makassar',
    'Rice terraces, temples and surf.',
  );
  const dubai = await place(
    'dubai',
    'Dubai',
    'United Arab Emirates',
    'international',
    'Asia/Dubai',
    'A tall skyline with the desert right behind it.',
  );

  const pack = (data: {
    slug: string;
    destinationId: string;
    picture: string;
    title: string;
    summary: string;
    places: string[];
    days: string[];
    included: string[];
    excluded: string[];
    rates: [number, number, number, number, number, number, number];
    featured?: boolean;
  }) => {
    const [a3, a4, a5, child, breakfast, lunch, dinner] = data.rates.map(rupees) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    return db.package.create({
      data: {
        slug: data.slug,
        destinationId: data.destinationId,
        title: data.title,
        summary: data.summary,
        places: data.places,
        imageFileIds: [pictures[data.picture]!],
        status: 'published',
        featured: data.featured ?? false,
        itinerary: json(docFromLines(...data.days)),
        inclusions: json(docFromList(...data.included)),
        exclusions: json(docFromList(...data.excluded)),
        rateAdultNight3Star: a3,
        rateAdultNight4Star: a4,
        rateAdultNight5Star: a5,
        rateChildNight: child,
        rateBreakfast: breakfast,
        rateLunch: lunch,
        rateDinner: dinner,
      },
    });
  };
  const shared = {
    included: ['Hotel stay', 'Airport pick-up and drop', 'Sightseeing by private car'],
    excluded: ['Flights', 'Entry tickets', 'Personal expenses'],
  };
  const goaPack = await pack({
    ...shared,
    slug: 'goa-north-and-south',
    destinationId: goa.id,
    picture: 'goa-coast',
    title: 'Goa, north and south',
    summary: 'Both coasts, with time to do nothing.',
    places: ['Baga', 'Fort Aguada', 'Old Goa', 'Palolem'],
    days: [
      'Day 1: Arrive, check in, sunset at Baga.',
      'Day 2: Fort Aguada and the northern beaches.',
      'Day 3: Old Goa churches and Panjim.',
      'Day 4: South to Palolem.',
      'Day 5: Palolem at leisure, or a boat to Butterfly Beach.',
      'Day 6: Free morning, then departure.',
    ],
    rates: [2200, 3600, 7200, 1100, 250, 450, 550],
    featured: true,
  });
  await pack({
    ...shared,
    slug: 'kerala-hills-and-backwaters',
    destinationId: kerala.id,
    picture: 'kerala-water',
    title: 'Kerala hills and backwaters',
    summary: 'Tea country first, then a night on the water.',
    places: ['Munnar', 'Thekkady', 'Alleppey'],
    days: [
      'Day 1: Arrive in Kochi, drive to Munnar.',
      'Day 2: Tea gardens and Eravikulam.',
      'Day 3: Thekkady spice walk.',
      'Day 4: Houseboat in Alleppey.',
      'Day 5: Fort Kochi, the harbour and an evening of Kathakali.',
      'Day 6: Departure from Kochi.',
    ],
    rates: [2500, 4100, 7900, 1250, 250, 450, 500],
    featured: true,
  });
  await pack({
    ...shared,
    slug: 'bali-ubud-and-the-coast',
    destinationId: bali.id,
    picture: 'bali-path',
    title: 'Bali, Ubud and the coast',
    summary: 'Rice terraces in the morning, the sea by evening.',
    places: ['Ubud', 'Tegallalang', 'Uluwatu', 'Nusa Dua'],
    days: [
      'Day 1: Arrive, transfer to Ubud.',
      'Day 2: Tegallalang terraces and the monkey forest.',
      'Day 3: Temples and a cooking class.',
      'Day 4: Move to the coast, Uluwatu at sunset.',
      'Day 5: Beach day.',
      'Day 6: Departure.',
    ],
    rates: [3800, 6200, 11500, 1900, 400, 700, 900],
    featured: true,
  });
  await db.promotion.create({
    data: {
      title: 'Two nights more in Goa',
      body: 'Ask for a longer stay when you send your request. We will look for the best rate.',
      packageId: goaPack.id,
      imageFileId: pictures['goa-coast'],
      startsAt: new Date(Date.now() - DAY),
      endsAt: new Date(Date.now() + 90 * DAY),
    },
  });

  const lines = ['Sample vendors for local development:'];
  for (const [email, companyName, contactPerson, contactPhone, places] of [
    ['vendor1@travel.local', 'Sea Breeze Holidays', 'Anita Desouza', '+919811100001', [goa.id, kerala.id, bali.id]],
    ['vendor2@travel.local', 'Coconut Trail Tours', 'Ravi Menon', '+919811100002', [goa.id, kerala.id, dubai.id]],
  ] as [string, string, string, string, string[]][]) {
    const password = randomBytes(9).toString('base64url');
    await db.profile.create({
      data: {
        role: 'vendor',
        email,
        displayName: contactPerson,
        credential: { create: { passwordHash: await hashPassword(password) } },
        vendor: {
          create: {
            companyName,
            contactPerson,
            contactPhone,
            status: 'active',
            destinations: { create: places.map((destinationId) => ({ destinationId })) },
          },
        },
      },
    });
    lines.push(`  ${email}  ${password}  (${companyName})`);
  }
  await saveOnce('dev-accounts.txt', [...lines, '', `Travellers: any phone number, code ${env.OTP_DEV_CODE ?? ''}`]);
}

try {
  await admin();
  await template();
  await policies();
  if (env.NODE_ENV !== 'production' || env.TEST_SERVER) await samples();
  console.log('Seed finished.');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
