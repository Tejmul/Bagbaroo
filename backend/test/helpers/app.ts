import { randomInt } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { PrismaPg } from '@prisma/adapter-pg';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { generate } from 'otplib';
import supertest, { type Test } from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configure, openApi } from '../../src/bootstrap.js';
import { hashPassword } from '../../src/common/crypto/passwords.js';
import { RedisService } from '../../src/common/redis/redis.service.js';
import { docFromLines, docFromList } from '../../src/common/rich-text/rich-text.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { newTotp } from '../../src/modules/auth/auth.service.js';
import { ADMIN, ORIGIN, OWNER_URL } from './settings.js';

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export interface Person {
  id: string;
  token: string;
  cookie: string;
}
export interface VendorPerson extends Person {
  vendorId: string;
  email: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
}

const json = (v: unknown) => v as object;
/** Every call comes from its own address, so limits per address do not disturb tests about something else. */
export const someIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

export class TestApp {
  private constructor(
    readonly nest: NestExpressApplication,
    readonly db: PrismaClient,
    readonly port: number,
  ) {}
  totpSecret = '';

  static async start(): Promise<TestApp> {
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: OWNER_URL }) });
    const nest = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false, abortOnError: false });
    await configure(nest);
    await nest.listen(0);
    const app = new TestApp(nest, db, (nest.getHttpServer().address() as AddressInfo).port);
    await app.reset();
    return app;
  }
  async stop() {
    await this.nest.close();
    await this.db.$disconnect();
  }

  async reset() {
    const tables = await this.db.$queryRaw<
      { t: string }[]
    >`SELECT quote_ident(tablename) AS t FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'audit_log')`; // the audit log refuses to be emptied, even here
    await this.db.$executeRawUnsafe(`TRUNCATE ${tables.map((r) => r.t).join(', ')} CASCADE`);
    await this.redis.flushdb();
    const totp = newTotp(ADMIN.email, { TOTP_ENCRYPTION_KEY: process.env.TOTP_ENCRYPTION_KEY!, BUSINESS_NAME: 'Test' });
    this.totpSecret = totp.secret;
    await this.db.profile.create({
      data: {
        role: 'admin',
        email: ADMIN.email,
        displayName: 'Admin',
        credential: {
          create: {
            passwordHash: await hashPassword(ADMIN.password),
            totpSecretEnc: totp.secretEnc,
            recoveryCodeHashes: totp.recoveryHashes,
          },
        },
      },
    });
    await this.db.quotationTemplate.create({
      data: {
        id: 1,
        header: json(docFromLines('Test Travel')),
        footer: json(docFromLines('Thank you')),
        defaultTerms: json(docFromList('Pay before you travel.')),
        sections: [
          { key: 'summary', title: 'Trip summary', kind: 'auto' },
          { key: 'plan', title: 'Plan', kind: 'rich_text' },
          { key: 'included', title: 'Included', kind: 'rich_text' },
          { key: 'excluded', title: 'Not included', kind: 'rich_text' },
          { key: 'cost', title: 'Cost', kind: 'cost' },
        ],
      },
    });
  }

  get redis() {
    return this.nest.get(RedisService).client;
  }
  async resetLimits() {
    const keys = await this.redis.keys('rl:*');
    if (keys.length) await this.redis.del(...keys);
  }
  openApi = () => openApi(this.nest);

  call(method: Method, path: string, who?: { token: string } | null, body?: object): Test {
    const req = supertest(this.nest.getHttpServer())[method](`/api/v1${path}`).set('X-Forwarded-For', someIp());
    if (who) req.set('Authorization', `Bearer ${who.token}`);
    return body ? req.send(body) : req;
  }
  /** A call that has to work for the test to mean anything. */
  async ok<T = Record<string, never>>(
    method: Method,
    path: string,
    who?: { token: string } | null,
    body?: object,
  ): Promise<T> {
    const res = await this.call(method, path, who, body);
    if (res.status >= 300) throw new Error(`${method.toUpperCase()} ${path} answered ${res.status}: ${res.text}`);
    return res.body as T;
  }

  private person(
    res: { body: { accessToken: string; profile: { id: string } }; headers: Record<string, unknown> },
    session = res.body,
  ): Person {
    return { id: session.profile.id, token: session.accessToken, cookie: cookieOf(res) };
  }
  async user(
    phone = `+9198${randomInt(10_000_000, 99_999_999)}`,
    name = 'Meera Iyer',
  ): Promise<Person & { phone: string; name: string }> {
    const res = await this.call('post', '/auth/user/otp/verify', null, { phone, code: '123456' }).expect(200);
    const person = this.person(res);
    await this.ok('patch', '/me', person, { displayName: name });
    return { ...person, phone, name };
  }
  async vendor(
    companyName: string,
    destinationIds: string[] = [],
    password = 'a-vendor-password-9',
    email?: string,
  ): Promise<VendorPerson> {
    const slug = companyName.toLowerCase().replace(/\W+/g, '');
    const details = {
      companyName,
      contactPerson: `Contact ${companyName}`,
      contactPhone: `+9197${randomInt(10_000_000, 99_999_999)}`,
      email: email ?? `hello@${slug}.example`,
    };
    const { vendor } = await this.db.profile.create({
      data: {
        role: 'vendor',
        email: details.email,
        displayName: details.contactPerson,
        credential: { create: { passwordHash: await hashPassword(password) } },
        vendor: {
          create: {
            companyName,
            contactPerson: details.contactPerson,
            contactPhone: details.contactPhone,
            status: 'active',
            destinations: { create: destinationIds.map((destinationId) => ({ destinationId })) },
          },
        },
      },
      include: { vendor: true },
    });
    const res = await this.call('post', '/auth/login', null, { email: details.email, password }).expect(200);
    return { ...this.person(res, res.body.session), ...details, vendorId: vendor!.id };
  }
  async admin(): Promise<Person> {
    const { challengeId } = await this.ok<{ challengeId: string }>('post', '/auth/login', null, ADMIN);
    // Each code works once; the tests may sign in again within the same half minute.
    await this.redis.del(...(await this.redis.keys('totp:used:*')), 'none');
    return this.person(
      await this.call('post', '/auth/login/code', null, {
        challengeId,
        code: await generate({ secret: this.totpSecret }),
      }).expect(200),
    );
  }
  refresh(cookie: string, origin = ORIGIN) {
    return this.call('post', '/auth/refresh')
      .set('Origin', origin)
      .set('X-Requested-With', 'web')
      .set('Cookie', cookie);
  }
}

export const cookieOf = (res: { headers: Record<string, unknown> }) =>
  String((res.headers['set-cookie'] as string[] | undefined)?.[0]?.split(';')[0] ?? '');
