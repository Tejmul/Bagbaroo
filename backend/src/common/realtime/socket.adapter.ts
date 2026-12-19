import { IoAdapter } from '@nestjs/platform-socket.io';
import type { INestApplicationContext } from '@nestjs/common';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import type { Env } from '../../config/env.js';

/** Socket.IO limited to the known frontends, with Redis so that several servers share the rooms. */
export class SocketAdapter extends IoAdapter {
  private clients: Redis[] = [];

  constructor(
    app: INestApplicationContext,
    private readonly env: Env,
  ) {
    super(app);
  }

  async connect() {
    this.clients = [0, 1].map(() => new Redis(this.env.REDIS_URL, { lazyConnect: true }));
    for (const c of this.clients) c.on('error', () => undefined);
    await Promise.all(this.clients.map((c) => c.connect()));
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const origins = this.env.FRONTEND_ORIGINS;
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: origins, credentials: false },
      // Browsers always send their origin; a page from anywhere else is turned away before the handshake.
      allowRequest: (req: { headers: { origin?: string } }, done: (e: string | null, ok: boolean) => void) =>
        done(null, !req.headers.origin || origins.includes(req.headers.origin)),
      maxHttpBufferSize: 100_000,
      serveClient: false,
    } as ServerOptions);
    server.adapter(createAdapter(this.clients[0]!, this.clients[1]!));
    return server;
  }

  override async dispose() {
    for (const c of this.clients) c.disconnect();
    await super.dispose();
  }
}
