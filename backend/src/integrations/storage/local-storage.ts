import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, resolve, sep } from 'node:path';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { LINK_SECONDS, StorageProvider } from './storage.provider.js';

const MAX = 11 * 1024 * 1024;

/**
 * Stand-in for R2: files on disk behind its own tiny server on its own port,
 * so files never come from the API's origin, and links are signed and expire like the real thing.
 * On a developer's computer it answers on localhost only. On a test server it is given the address it is reached at
 * from outside, and listens for the proxy in front of it.
 */
export class LocalStorage extends StorageProvider implements OnModuleInit, OnModuleDestroy {
  private readonly secret = randomBytes(32);
  private readonly root: string;
  private readonly base: string;
  private server?: Server;

  constructor(
    dir: string,
    private readonly port: number,
    private readonly corsOrigins: string[],
    private readonly outside?: string,
  ) {
    super();
    this.root = resolve(dir);
    this.base = outside ?? `http://localhost:${port}`;
  }

  async onModuleInit() {
    await mkdir(this.root, { recursive: true });
    this.server = createServer((req, res) => void this.handle(req, res).catch(() => res.writeHead(500).end()));
    await new Promise<void>((ok, fail) =>
      this.server!.once('error', fail).listen(this.port, this.outside ? '0.0.0.0' : 'localhost', ok),
    );
  }
  async onModuleDestroy() {
    this.server?.closeAllConnections();
    await new Promise((done) => (this.server ? this.server.close(done) : done(undefined)));
  }

  private path(key: string) {
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep)) throw new Error('bad key');
    return full;
  }
  private sign(params: Record<string, string>) {
    const query = new URLSearchParams(params);
    query.sort();
    return `${query.toString()}&sig=${createHmac('sha256', this.secret).update(query.toString()).digest('hex')}`;
  }
  private verified(url: URL): URLSearchParams | null {
    const query = new URLSearchParams(url.search);
    const given = Buffer.from(query.get('sig') ?? '');
    query.delete('sig');
    query.sort();
    const wanted = Buffer.from(createHmac('sha256', this.secret).update(query.toString()).digest('hex'));
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted) || Number(query.get('exp')) < Date.now())
      return null;
    return query;
  }

  private async handle(req: IncomingMessage, res: ServerResponse) {
    const origin = req.headers.origin;
    if (origin && this.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'PUT, GET');
      res.setHeader('Access-Control-Allow-Headers', 'content-type');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    const url = new URL(req.url ?? '/', this.base);

    if (req.method === 'GET' && url.pathname.startsWith('/public/')) {
      const body = await readFile(this.path(url.pathname.slice(1))).catch(() => null);
      if (!body) return void res.writeHead(404).end();
      return void res
        .writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' })
        .end(body);
    }
    const query = this.verified(url);
    if (!query || query.get('op') !== req.method) return void res.writeHead(403).end();
    const key = query.get('key')!;
    if (req.method === 'GET') {
      const body = await readFile(this.path(key)).catch(() => null);
      if (!body) return void res.writeHead(404).end();
      const name = query.get('name');
      return void res
        .writeHead(200, {
          'Content-Type': query.get('type')!,
          ...(name && { 'Content-Disposition': `attachment; filename="${name}"` }),
        })
        .end(body);
    }
    if (req.headers['content-type'] !== query.get('type')) return void res.writeHead(403).end();
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > MAX) return void res.writeHead(413).end();
      chunks.push(chunk);
    }
    if (size !== Number(query.get('size'))) return void res.writeHead(403).end();
    await this.write(key, Buffer.concat(chunks));
    res.writeHead(200).end();
  }

  private async write(key: string, body: Buffer) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async createUploadUrl(key: string, contentType: string, size: number) {
    const exp = Date.now() + LINK_SECONDS * 1000;
    return {
      url: `${this.base}/?${this.sign({ op: 'PUT', key, type: contentType, size: String(size), exp: String(exp) })}`,
      expiresAt: new Date(exp),
    };
  }
  async createDownloadUrl(key: string, options: { filename?: string; contentType: string }) {
    const exp = String(Date.now() + LINK_SECONDS * 1000);
    return `${this.base}/?${this.sign({ op: 'GET', key, type: options.contentType, exp, ...(options.filename && { name: options.filename }) })}`;
  }
  async get(key: string, maxBytes: number) {
    const info = await stat(this.path(key)).catch(() => null);
    return info && info.size <= maxBytes ? readFile(this.path(key)) : null;
  }
  put = (key: string, body: Buffer, _type: string, _isPublic: boolean) => this.write(key, body);
  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
  publicUrl = (key: string) => `${this.base}/${key}`;
}
