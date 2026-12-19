import { randomUUID } from 'node:crypto';
import { Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Subscription } from 'rxjs';
import type { DefaultEventsMap, Namespace, Socket } from 'socket.io';
import type { Actor } from '../../common/auth/actor.js';
import { loggable } from '../../common/errors/loggable.js';
import { TokenService } from '../../common/auth/token.service.js';
import { requestContext } from '../../common/context/request-context.js';
import { AppError } from '../../common/errors/app-error.js';
import { globalValidation } from '../../common/errors/validation.js';
import { IdParam } from '../../common/dto/common.dto.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { Realtime } from '../../common/realtime/realtime.js';
import { SocketSendDto, type MessageDto } from './chat.dto.js';
import { ChatService } from './chat.service.js';

type ChatSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, { actor: Actor; token: string }>;
type Ack<T> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };

/**
 * Sockets sit in rooms the server derives from the verified token: one per person, one per session.
 * Clients never name a room, and every event is addressed to people, in the shape their role may see.
 */
@WebSocketGateway({ namespace: '/chat' })
export class ChatGateway implements OnGatewayInit<Namespace>, OnModuleDestroy {
  @WebSocketServer() private readonly server: Namespace;
  private readonly logger = new Logger('ChatGateway');
  private readonly pipe = globalValidation();
  private subscription?: Subscription;

  constructor(
    private readonly tokens: TokenService,
    private readonly chats: ChatService,
    private readonly realtime: Realtime,
    private readonly limiter: RateLimiter,
  ) {}

  afterInit(server: Namespace) {
    server.use((socket: ChatSocket, next) => {
      this.admit(socket).then(
        () => next(),
        () => next(new Error('UNAUTHENTICATED')),
      );
    });
    this.subscription = this.realtime.events.subscribe((e) => {
      if (e.kind === 'profile') server.to(`profile:${e.profileId}`).emit(e.event, e.payload);
      else {
        const room = e.sessionId ? `session:${e.sessionId}` : `profile:${e.profileId}`;
        server.to(room).emit('session:ended', {});
        server.in(room).disconnectSockets(true);
      }
    });
  }
  onModuleDestroy() {
    this.subscription?.unsubscribe();
  }

  private async admit(socket: ChatSocket) {
    await this.limiter.hit(`socket:${socket.handshake.address}`, { max: 60, seconds: 60 });
    const token: unknown = socket.handshake.auth.token;
    const actor = await this.tokens.authenticate(typeof token === 'string' ? token : undefined);
    socket.data.actor = actor;
    socket.data.token = token as string;
    await socket.join([`profile:${actor.profileId}`, `session:${actor.sessionId}`]);
    // The connection may not outlive the token it was opened with.
    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, this.tokens.expiresAt(token as string) - Date.now()),
    );
    socket.on('disconnect', () => clearTimeout(timer));
  }

  @SubscribeMessage('message:send')
  send(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown): Promise<Ack<MessageDto>> {
    return this.handle(socket, async (actor) => {
      const { chatId, ...body } = (await this.pipe.transform(payload, {
        type: 'body',
        metatype: SocketSendDto,
      })) as SocketSendDto;
      return this.chats.send(actor, chatId, body);
    });
  }

  @SubscribeMessage('chat:read')
  read(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: { chatId?: unknown } | null): Promise<Ack<null>> {
    return this.handle(socket, async (actor) => {
      const { id } = (await this.pipe.transform(
        { id: payload?.chatId },
        { type: 'body', metatype: IdParam },
      )) as IdParam;
      await this.chats.markRead(actor, id);
      return null;
    });
  }

  private handle<T>(socket: ChatSocket, work: (actor: Actor) => Promise<T>): Promise<Ack<T>> {
    return requestContext.run(
      { requestId: randomUUID(), ip: socket.handshake.address, userAgent: '' },
      async (): Promise<Ack<T>> => {
        try {
          // Checked again each time, so a block or sign-out cannot be outrun by an open socket.
          const actor = await this.tokens.authenticate(socket.data.token);
          return { ok: true, data: await work(actor) };
        } catch (e) {
          if (e instanceof AppError)
            return { ok: false, error: { code: e.code, message: e.message, ...(e.fields && { fields: e.fields }) } };
          this.logger.error({ msg: 'socket event failed', err: loggable(e) });
          return {
            ok: false,
            error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' },
          };
        }
      },
    );
  }
}
