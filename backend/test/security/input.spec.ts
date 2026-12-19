import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loggable } from '../../src/common/errors/loggable.js';
import { docHtml, docText, type RichDoc } from '../../src/common/rich-text/rich-text.js';
import { PdfRenderer, type ChromiumPdf } from '../../src/integrations/pdf/pdf-renderer.js';
import { quotationHtml } from '../../src/modules/quotations/document.js';
import { TestApp, type Person } from '../helpers/app.js';
import { bookedTrip, catalogue } from '../helpers/trips.js';
import { pdfText } from '../helpers/pdf.js';

let app: TestApp;
let admin: Person;
let user: Person;
let chatId: string;
const SCRIPT = '<script>alert(1)</script><img src=x onerror=alert(1)>';
beforeAll(async () => {
  app = await TestApp.start();
  admin = await app.admin();
  user = await app.user();
  const goa = (await catalogue(app)).destination.id;
  chatId = (await bookedTrip(app, { user, vendor: await app.vendor('Input Check', [goa]), admin }, goa)).chatId;
});
afterAll(() => app.stop());
beforeEach(() => app.resetLimits());

describe('rich text', () => {
  const put = (doc: unknown) => app.call('put', '/admin/policies/terms', admin, { doc });
  it.each([
    [
      'a link',
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }],
      },
    ],
    ['an image', { type: 'image', attrs: { src: 'http://169.254.169.254/' } }],
    ['raw HTML', { type: 'html', content: SCRIPT }],
    ['an unknown node', { type: 'iframe' }],
    ['a bad shape', 'just text'],
    ['a node in the wrong place', { type: 'tableCell' }],
  ])('refuses %s', async (_, node) => {
    await put({ type: 'doc', content: [node] }).expect(400);
  });
  it('drops attributes it does not know', async () => {
    await put({
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { style: 'x', onclick: 'y' }, content: [{ type: 'text', text: SCRIPT }] }],
    }).expect(200);
    const { doc } = await app.ok<{ doc: RichDoc }>('get', '/public/policies/terms');
    expect(doc).toEqual({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: SCRIPT }] }] });
    expect(docHtml(doc)).not.toMatch(/<script|<img/);
    expect(docText(doc)).toContain(SCRIPT);
  });
});

describe('the PDF', () => {
  it('prints hostile text as text and runs nothing', async () => {
    const doc: RichDoc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: SCRIPT }] }] };
    const html = await quotationHtml({
      title: SCRIPT,
      logo: null,
      header: doc,
      footer: doc,
      terms: doc,
      summary: [{ label: SCRIPT, value: SCRIPT }],
      total: 5,
      currency: 'INR',
      validUntil: SCRIPT,
      content: {
        sections: [
          { key: 'plan', title: SCRIPT, kind: 'rich_text', doc },
          { key: 'cost', title: 'Cost', kind: 'cost', rows: [{ label: SCRIPT, amount: 5 }] },
        ],
      },
    });
    expect(html).not.toMatch(/<script|<img/);
    const pdf = await app.nest.get(PdfRenderer).render(html);
    expect((await pdfText(pdf)).replace(/\s+/g, '')).toContain('<script>alert(1)</script>');
  });
  it('cannot be made to fetch anything, inside or outside the network', async () => {
    const hits: string[] = [];
    const trap = createServer((req, res) => void (hits.push(req.url ?? ''), res.end('secret'))).listen(0);
    const base = `http://localhost:${(trap.address() as AddressInfo).port}`;
    const pdf = app.nest.get<PdfRenderer, ChromiumPdf>(PdfRenderer);
    await pdf.render(
      `<img src="${base}/img"><iframe src="${base}/frame"></iframe><link rel="stylesheet" href="${base}/css"><iframe src="file:///etc/passwd"></iframe><style>@import url(${base}/import);body{background:url(${base}/bg)}</style><script>fetch("${base}/js")</script><p>ok</p>`,
    );
    expect(pdf.refused.length).toBeGreaterThan(0);
    // A page that tries to walk away is not printed at all.
    await pdf.render(`<meta http-equiv="refresh" content="0;url=${base}/refresh"><p>ok</p>`).catch(() => undefined);
    expect(hits).toEqual([]);
    trap.close();
  });
});

describe('uploads', () => {
  const slot = (contentType: string, size: number) =>
    app.call('post', '/files/upload-url', user, { purpose: 'chat_attachment', contextId: chatId, contentType, size });
  async function send(contentType: string, body: Buffer) {
    const { body: s } = await slot(contentType, body.length).expect(201);
    const put = await fetch(s.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': contentType },
      body: new Uint8Array(body),
    });
    expect(put.status).toBe(200);
    return { id: s.fileId as string, url: s.uploadUrl as string };
  }
  it('refuse types outside the list and files that are too large', async () => {
    for (const type of ['image/svg+xml', 'text/html', 'application/zip', 'application/x-msdownload'])
      await slot(type, 100).expect(400);
    await slot('image/png', 11 * 1024 * 1024).expect(400);
  });
  it('look at the bytes, not at the name of the type', async () => {
    for (const body of [
      Buffer.from('<html><script>alert(1)</script>'),
      Buffer.from('%PDF-1.4 not an image'),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]),
    ]) {
      const { id } = await send('image/png', body);
      await app.call('post', `/files/${id}/complete`, user).expect(400);
      await app.call('get', `/files/${id}/url`, user).expect(404);
    }
  });
  it('are made again from scratch, without hidden location data, and the upload link cannot replace them', async () => {
    const photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#F6A91B' } })
      .withExif({ IFD0: { Copyright: 'SECRET-PLACE' } })
      .jpeg()
      .toBuffer();
    expect(photo.includes('SECRET-PLACE')).toBe(true);
    const { id, url } = await send('image/jpeg', photo);
    await app.ok('post', `/files/${id}/complete`, user);
    await fetch(url, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: new Uint8Array(photo) });
    const { url: link } = await app.ok<{ url: string }>('get', `/files/${id}/url`, user);
    const served = Buffer.from(await (await fetch(link)).arrayBuffer());
    expect(served.includes('SECRET-PLACE')).toBe(false);
    expect((await sharp(served).metadata()).format).toBe('webp');
  });
  it('are served only through a signed link that cannot be edited', async () => {
    const { id } = await send(
      'image/png',
      await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } })
        .png()
        .toBuffer(),
    );
    await app.ok('post', `/files/${id}/complete`, user);
    const { url } = await app.ok<{ url: string }>('get', `/files/${id}/url`, user);
    const { storageKey } = await app.db.file.findUniqueOrThrow({ where: { id } });
    const edited = new URL(url);
    edited.searchParams.set('key', '../../../../etc/passwd');
    expect((await fetch(edited)).status).toBe(403);
    expect((await fetch(`${new URL(url).origin}/${storageKey}`)).status).toBe(403);
    expect([403, 404, 500]).toContain((await fetch(`${new URL(url).origin}/public/..%2f..%2f..%2fetc/passwd`)).status);
  });
});

describe('requests', () => {
  it('that are broken get a short answer that reveals nothing', async () => {
    const broken = await app
      .call('post', '/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
    expect(Object.keys(broken.body.error).sort()).toEqual(['code', 'message', 'requestId']);
    await app.call('get', '/me/bookings/1', user).expect(400);
    await app.call('get', "/me/bookings/1' OR '1'='1", user).expect(400);
    expect((await app.call('get', '/nowhere')).body.error.code).toBe('NOT_FOUND');
    for (const res of [broken, await app.call('get', '/nowhere')])
      expect(res.text).not.toMatch(/node_modules|prisma|\.js|\.ts|stack/i);
  });
  it('that are too large are refused', async () => {
    await app
      .call('post', `/chats/${chatId}/messages`, user, { body: 'x'.repeat(1_200_000), clientId: randomUUID() })
      .expect(413);
    await app
      .call('post', `/chats/${chatId}/messages`, user, { body: 'x'.repeat(4001), clientId: randomUUID() })
      .expect(400);
  });
  it('from another website are not readable, and headers are set', async () => {
    const evil = await app.call('get', '/public/destinations').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
    const own = await app.call('get', '/public/destinations').set('Origin', 'http://localhost:3100');
    expect(own.headers).toMatchObject({
      'access-control-allow-origin': 'http://localhost:3100',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    });
    expect(own.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(own.headers['x-powered-by']).toBeUndefined();
    expect(own.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('are limited per address and per person', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 125; i++) statuses.push((await app.call('get', '/me', user)).status);
    expect(statuses.slice(0, 120).every((s) => s === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('the log', () => {
  const failure = (work: PromiseLike<unknown>) =>
    Promise.resolve(work).then(
      () => {
        throw new Error('this had to fail');
      },
      (e: unknown) => e as Error,
    );
  it('never holds the values that were being saved when the database refuses them', async () => {
    const phone = '+919876543210';
    const errors = [
      await failure(
        app.db.profile.create({ data: { role: 'user', phone, displayName: 'Private Name', unknownField: 1 } as never }),
      ),
      await failure(app.db.profile.findFirst({ where: { id: `Private Name ${phone}` } })),
    ];
    for (const error of errors) {
      expect(error.message).toContain(phone); // Prisma does print it, which is why it must not be logged as it is
      const written = JSON.stringify(loggable(error));
      expect(written).not.toMatch(/9876543210|Private Name/);
      expect(written).toContain('PrismaClient');
    }
  });
  it('still says what went wrong and where', () => {
    const entry = loggable(new Error('Twilio answered 500'));
    expect(entry.message).toBe('Twilio answered 500');
    expect(entry.at[0]).toContain('input.spec');
    expect(loggable('a string')).toEqual({ name: 'unknown', at: [] });
  });
});
