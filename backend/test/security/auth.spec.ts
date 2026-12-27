import { createHmac } from 'node:crypto';
import { io } from 'socket.io-client';
import { generate } from 'otplib';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ENV, parseEnv, type Env } from '../../src/config/env.js';
import { EmailProvider } from '../../src/integrations/email/email.provider.js';
import type { FakeEmail } from '../../src/integrations/email/fake-email.js';
import { DEMO } from '../../src/modules/auth/auth.service.js';
import { TestApp, cookieOf, type Person } from '../helpers/app.js';
import { ADMIN, ORIGIN } from '../helpers/settings.js';

let app: TestApp;
let admin: Person;
beforeAll(async () => {
  app = await TestApp.start();
  admin = await app.admin();
});
afterAll(() => app.stop());
beforeEach(() => app.resetLimits());

const me = (token: string) => app.call('get', '/me', { token });
const linkToken = () =>
  /#token=([\w-]{43})/.exec(JSON.stringify(app.nest.get<EmailProvider, FakeEmail>(EmailProvider).sent.at(-1)))![1]!;

describe('one-time codes', () => {
  const phone = '+919812345670';
  it('need the bot check and are limited per phone', async () => {
    await app.call('post', '/auth/user/otp/send', null, { phone, botToken: 'fail' }).expect(400);
    for (let i = 0; i < 3; i++)
      await app.call('post', '/auth/user/otp/send', null, { phone, botToken: 'ok' }).expect(204);
    const res = await app.call('post', '/auth/user/otp/send', null, { phone, botToken: 'ok' }).expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });
  it('are limited per address', async () => {
    const send = (i: number) =>
      app
        .call('post', '/auth/user/otp/send', null, { phone: `+9198123000${10 + i}`, botToken: 'ok' })
        .set('X-Forwarded-For', '10.9.9.9');
    for (let i = 0; i < 10; i++) await send(i).expect(204);
    await send(11).expect(429);
  });
  it('lock the phone after five wrong guesses, even when all arrive at once', async () => {
    const guess = (code: string) => app.call('post', '/auth/user/otp/verify', null, { phone, code });
    const answers = await Promise.all(Array.from({ length: 12 }, (_, i) => guess(String(200000 + i))));
    expect(answers.filter((r) => r.status === 400).length).toBeLessThanOrEqual(5);
    await guess('123456').expect(429); // the right code no longer helps
  });
  it('accept Indian and international numbers and refuse nonsense', async () => {
    await app.call('post', '/auth/user/otp/send', null, { phone: '+14155552671', botToken: 'ok' }).expect(204);
    for (const bad of ['12345', '+910000000000', "+91' OR 1=1", ''])
      await app.call('post', '/auth/user/otp/send', null, { phone: bad, botToken: 'ok' }).expect(400);
  });
});

describe('passwords', () => {
  it('give the same answer for an unknown email and a wrong password', async () => {
    const v = await app.vendor('Password Check');
    const wrong = await app
      .call('post', '/auth/login', null, { email: v.email, password: 'not-it-at-all' })
      .expect(401);
    const unknown = await app
      .call('post', '/auth/login', null, { email: 'nobody@example.com', password: 'not-it-at-all' })
      .expect(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
    // Forgotten passwords do not reveal it either.
    for (const email of [v.email, 'nobody@example.com'])
      await app.call('post', '/auth/vendor/password/forgot', null, { email, botToken: 'ok' }).expect(204);
  });
  it('lock the account after five wrong attempts and tell the admin', async () => {
    const v = await app.vendor('Lock Check');
    for (let i = 0; i < 5; i++)
      await app.call('post', '/auth/login', null, { email: v.email, password: `wrong-${i}` }).expect(401);
    await app.call('post', '/auth/login', null, { email: v.email, password: 'a-vendor-password-9' }).expect(429);
    expect(await app.db.notification.count({ where: { type: 'security' } })).toBeGreaterThan(0);
  });
  it('are one door for vendors and the admin, and say nothing about who is who', async () => {
    const v = await app.vendor('One Door');
    const vendor = await app.call('post', '/auth/login', null, { email: v.email, password: 'a-vendor-password-9' });
    expect(vendor.body).toMatchObject({ challengeId: null, session: { profile: { role: 'vendor' } } });
    // The admin's password alone opens nothing: no token and no cookie, only the question for the code.
    const admin = await app.call('post', '/auth/login', null, ADMIN).expect(200);
    expect(admin.body.session).toBeNull();
    expect(admin.headers['set-cookie']).toBeUndefined();
    // A wrong password for the admin looks exactly like one for anybody else.
    const wrong = await app.call('post', '/auth/login', null, { ...ADMIN, password: 'not-it-at-all' }).expect(401);
    const nobody = await app
      .call('post', '/auth/login', null, { email: 'nobody@example.com', password: 'not-it-at-all' })
      .expect(401);
    expect(wrong.body.error).toMatchObject({ code: nobody.body.error.code, message: nobody.body.error.message });
  });
  it('reset links work once, expire, and end every session', async () => {
    const v = await app.vendor('Reset Check');
    await app.call('post', '/auth/vendor/password/forgot', null, { email: v.email, botToken: 'ok' }).expect(204);
    const token = linkToken();
    expect(await app.db.passwordReset.count({ where: { tokenHash: token } })).toBe(0); // only a hash is stored
    await app.call('post', '/auth/vendor/password/reset', null, { token, password: 'password123' }).expect(400);
    await app.call('post', '/auth/vendor/password/reset', null, { token, password: 'quite-a-new-one-4' }).expect(204);
    await app.call('post', '/auth/vendor/password/reset', null, { token, password: 'quite-a-new-one-5' }).expect(400);
    await app.call('get', '/vendor/profile', v).expect(401);
    await app.refresh(v.cookie).expect(401);
    await app.call('post', '/auth/vendor/password/forgot', null, { email: v.email, botToken: 'ok' }).expect(204);
    await app.db.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await app
      .call('post', '/auth/vendor/password/reset', null, { token: linkToken(), password: 'quite-a-new-one-6' })
      .expect(400);
  });
});

describe('the admin', () => {
  it('needs a second factor, and each code works once', async () => {
    const login = () => app.ok<{ challengeId: string }>('post', '/auth/login', null, ADMIN);
    const { challengeId, ...rest } = await login();
    expect(rest).toEqual({ session: null });
    await app.call('post', '/auth/login/code', null, { challengeId, code: '000000' }).expect(400);
    await app.redis.del(...(await app.redis.keys('totp:used:*')), 'none');
    const code = await generate({ secret: app.totpSecret });
    await app.call('post', '/auth/login/code', null, { challengeId, code }).expect(200);
    await app.call('post', '/auth/login/code', null, { challengeId: (await login()).challengeId, code }).expect(400);
  });
  it('locks after five wrong codes', async () => {
    const { challengeId } = await app.ok<{ challengeId: string }>('post', '/auth/login', null, ADMIN);
    for (let i = 0; i < 5; i++)
      await app.call('post', '/auth/login/code', null, { challengeId, code: `00000${i}` }).expect(400);
    await app
      .call('post', '/auth/login/code', null, { challengeId, code: await generate({ secret: app.totpSecret }) })
      .expect(429);
    await app.redis.del(...(await app.redis.keys('lock*')));
  });
  it('is the only admin the database will hold', async () => {
    await expect(app.db.profile.create({ data: { role: 'admin', email: 'second@example.com' } })).rejects.toThrow();
  });
});

describe('sessions', () => {
  it('keep the refresh token out of reach of scripts and other sites', async () => {
    const res = await app
      .call('post', '/auth/user/otp/verify', null, { phone: '+919812345671', code: '123456' })
      .expect(200);
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0]!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
    expect(JSON.stringify(res.body)).not.toContain(cookieOf(res).split('=')[1]);
    await app.refresh(cookieOf(res), 'https://evil.example').expect(403);
    await app.call('post', '/auth/refresh').set('Cookie', cookieOf(res)).expect(403);
  });
  it('end completely when an old refresh token is used again', async () => {
    const u = await app.user();
    const next = await app.refresh(u.cookie).expect(200);
    await app.refresh(u.cookie).expect(401);
    await app.refresh(cookieOf(next)).expect(401);
    await me(next.body.accessToken).expect(401);
  });
  it('end at once on sign-out', async () => {
    const u = await app.user();
    await app
      .call('post', '/auth/logout')
      .set('Origin', ORIGIN)
      .set('X-Requested-With', 'web')
      .set('Cookie', u.cookie)
      .expect(204);
    await me(u.token).expect(401);
    await app.refresh(u.cookie).expect(401);
  });
  it('end at once, open sockets included, when the admin blocks a user', async () => {
    const u = await app.user();
    const socket = io(`http://localhost:${app.port}/chat`, {
      auth: { token: u.token },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise((ok, no) => socket.once('connect', () => ok(0)).once('connect_error', no));
    const gone = new Promise((ok) => socket.once('disconnect', ok));
    await app.ok('post', `/admin/users/${u.id}/block`, admin);
    await gone;
    await me(u.token).expect(401);
    await app.refresh(u.cookie).expect(401);
    await app.call('post', '/auth/user/otp/verify', null, { phone: u.phone, code: '123456' }).expect(401);
  });
  it('stop for a suspended vendor', async () => {
    const v = await app.vendor('Suspend Check');
    await app.ok('post', `/admin/vendors/${v.vendorId}/suspend`, admin);
    const res = await app.call('get', '/vendor/requests', v);
    expect([401, 403]).toContain(res.status);
  });
});

describe('access tokens', () => {
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const forge = (header: object, claims: object, secret: string) => {
    const body = `${b64(header)}.${b64(claims)}`;
    return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
  };
  it('cannot be forged, re-labelled, or used after they expire', async () => {
    const u = await app.user();
    const [head, body, sig] = u.token.split('.') as [string, string, string];
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString()) as object;
    const secret = process.env.JWT_SECRET!;
    await me(forge({ alg: 'HS256', typ: 'JWT' }, claims, secret)).expect(200); // proves the forging helper works
    const bad = [
      `${b64({ alg: 'none', typ: 'JWT' })}.${body}.`,
      `${head}.${b64({ ...claims, role: 'admin' })}.${sig}`,
      forge({ alg: 'HS256', typ: 'JWT' }, claims, 'some-other-secret-some-other-secret'),
      forge({ alg: 'HS256', typ: 'JWT' }, { ...claims, exp: 1 }, secret),
      forge({ alg: 'HS256', typ: 'JWT' }, { ...claims, aud: 'someone-else' }, secret),
      'nonsense',
    ];
    for (const token of bad) await me(token).expect(401);
  });
  it('are refused by the socket as well', async () => {
    for (const token of [undefined, 'nonsense', 'a.b.c']) {
      const socket = io(`http://localhost:${app.port}/chat`, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false,
      });
      expect((await new Promise<Error>((ok) => socket.once('connect_error', ok))).message).toBe('UNAUTHENTICATED');
      socket.close();
    }
  });
  it('do not open a socket from another website', async () => {
    const u = await app.user();
    const socket = io(`http://localhost:${app.port}/chat`, {
      auth: { token: u.token },
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { origin: 'https://evil.example' },
    });
    expect(
      await new Promise((ok) =>
        socket.once('connect_error', () => ok('refused')).once('connect', () => ok('connected')),
      ),
    ).toBe('refused');
    socket.close();
  });
});

it('vendor invitations work once and only for the invited email', async () => {
  await app
    .ok('post', '/admin/vendors/invitations', admin, { email: 'New.Partner@Example.com', destinationIds: [] })
    .catch(async () => {
      const d = await app.db.destination.create({
        data: { slug: 'inv', name: 'Inv', country: 'India', scope: 'domestic', timezone: 'Asia/Kolkata' },
      });
      await app.ok('post', '/admin/vendors/invitations', admin, {
        email: 'New.Partner@Example.com',
        destinationIds: [d.id],
      });
    });
  const token = linkToken();
  const body = {
    token,
    password: 'a-partner-password-2',
    companyName: 'New Partner',
    contactPerson: 'N P',
    contactPhone: '+919812300099',
  };
  await app.call('post', '/auth/vendor/invitation/accept', null, { ...body, email: 'other@example.com' }).expect(400);
  const tries = await Promise.all([1, 2, 3].map(() => app.call('post', '/auth/vendor/invitation/accept', null, body)));
  expect(tries.map((r) => r.status).sort()).toEqual([200, 400, 400]);
  expect(await app.db.profile.count({ where: { email: 'new.partner@example.com', role: 'vendor' } })).toBe(1);
});

describe('demo sign-in', () => {
  it('opens each of the three areas, and is written down', async () => {
    await app.vendor('Sample', [], 'a-vendor-password-9', DEMO.vendorEmail);
    const written = () => app.db.auditLog.count({ where: { action: 'signin.demo' } });
    const before = await written();
    for (const as of ['user', 'vendor', 'admin'] as const) {
      const res = await app.call('post', '/auth/demo', null, { as }).expect(200);
      expect(res.body.profile.role).toBe(as);
      await app
        .call('get', { user: '/me', vendor: '/vendor/profile', admin: '/admin/today' }[as], {
          token: res.body.accessToken,
        })
        .expect(200);
    }
    expect((await written()) - before).toBe(3);
    await app.call('post', '/auth/demo', null, { as: 'owner' }).expect(400);
  });
  it('does not exist when it is switched off', async () => {
    const env = app.nest.get<Env>(ENV);
    env.DEMO_LOGIN = false;
    try {
      const res = await app.call('post', '/auth/demo', null, { as: 'admin' }).expect(404);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(res.body.error.code).toBe((await app.call('post', '/auth/nowhere', null, {})).body.error.code);
    } finally {
      env.DEMO_LOGIN = true;
    }
  });
  it('cannot be switched on where sign-in codes are real', () =>
    expect(() =>
      parseEnv({
        ...process.env,
        OTP_PROVIDER: 'twilio',
        TWILIO_ACCOUNT_SID: 'x',
        TWILIO_AUTH_TOKEN: 'x',
        TWILIO_VERIFY_SERVICE_SID: 'x',
      }),
    ).toThrow(/DEMO_LOGIN/));
});

describe('the start-up check', () => {
  const good = () => ({
    ...process.env,
    NODE_ENV: 'production',
    FRONTEND_ORIGINS: 'https://travel.example',
    OTP_PROVIDER: 'twilio',
    OTP_DEV_CODE: '',
    SMS_PROVIDER: 'twilio',
    TWILIO_ACCOUNT_SID: 'x',
    TWILIO_AUTH_TOKEN: 'x',
    TWILIO_VERIFY_SERVICE_SID: 'x',
    TWILIO_MESSAGING_SERVICE_SID: 'x',
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 'x',
    STORAGE_PROVIDER: 'r2',
    R2_ACCOUNT_ID: 'x',
    R2_ACCESS_KEY_ID: 'x',
    R2_SECRET_ACCESS_KEY: 'x',
    R2_PRIVATE_BUCKET: 'x',
    R2_PUBLIC_BUCKET: 'x',
    R2_PUBLIC_BASE_URL: 'https://files.example',
    BOT_CHECK_PROVIDER: 'turnstile',
    TURNSTILE_SECRET_KEY: 'x',
    DEMO_LOGIN: 'false',
  });
  it('accepts a complete production setup', () => expect(() => parseEnv(good())).not.toThrow());
  it.each([
    ['the fake OTP', { OTP_PROVIDER: 'fake', OTP_DEV_CODE: '123456' }],
    ['a fixed OTP code', { OTP_DEV_CODE: '123456' }],
    ['demo sign-in', { DEMO_LOGIN: 'true' }],
    ['a short JWT secret', { JWT_SECRET: 'short' }],
    ['a fake bot check', { BOT_CHECK_PROVIDER: 'fake' }],
    ['local files', { STORAGE_PROVIDER: 'local' }],
    ['an http website', { FRONTEND_ORIGINS: 'http://travel.example' }],
    ['a missing database', { DATABASE_URL: '' }],
  ])('refuses %s in production', (_, change) =>
    expect(() => parseEnv({ ...good(), ...change })).toThrow(/Refusing to start/),
  );
  describe('on a test server', () => {
    const test = () => ({
      ...good(),
      TEST_SERVER: 'true',
      OTP_PROVIDER: 'fake',
      OTP_DEV_CODE: '480213',
      SMS_PROVIDER: 'fake',
      EMAIL_PROVIDER: 'fake',
      BOT_CHECK_PROVIDER: 'fake',
      STORAGE_PROVIDER: 'local',
      LOCAL_STORAGE_PUBLIC_URL: 'https://files.test.example',
    });
    it('lets the stand-ins run in production mode', () => expect(() => parseEnv(test())).not.toThrow());
    it('lets the owner open the demo to testers', () =>
      expect(() => parseEnv({ ...test(), DEMO_LOGIN: 'true' })).not.toThrow());
    it.each([
      ['the development code', { OTP_DEV_CODE: '123456' }],
      ['one digit six times', { OTP_DEV_CODE: '000000' }],
      ['an http website', { FRONTEND_ORIGINS: 'http://travel.example' }],
      ['files without an outside address', { LOCAL_STORAGE_PUBLIC_URL: '' }],
      ['files over http', { LOCAL_STORAGE_PUBLIC_URL: 'http://files.test.example' }],
    ])('still refuses %s', (_, change) =>
      expect(() => parseEnv({ ...test(), ...change })).toThrow(/Refusing to start/),
    );
  });
  it('never prints a value', () =>
    expect(() => parseEnv({ ...good(), JWT_SECRET: 'sneaky' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('sneaky') }),
    ));
});
