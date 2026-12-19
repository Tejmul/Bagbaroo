import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { listRoutes, routeProblems } from './common/auth/route-audit.js';
import { requestContext } from './common/context/request-context.js';
import { SocketAdapter } from './common/realtime/socket.adapter.js';
import { ENV, type Env } from './config/env.js';

/** Everything between "the modules exist" and "the app may listen". Tests and the real server both use it. */
export async function configure(app: NestExpressApplication): Promise<Env> {
  const env = app.get<Env>(ENV);
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api/v1');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.set('etag', false);
  app.use((req: Request, res: Response, next: NextFunction) => {
    const info = {
      requestId: randomUUID(),
      ip: req.ip ?? '',
      userAgent: (req.headers['user-agent'] ?? '').slice(0, 200),
    };
    res.setHeader('X-Request-Id', info.requestId);
    res.setHeader('Cache-Control', 'no-store');
    requestContext.run(info, next);
  });
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.enableCors({
    origin: env.FRONTEND_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With'],
    exposedHeaders: ['X-Request-Id', 'Retry-After'],
    maxAge: 600,
  });
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '1mb' });

  const sockets = new SocketAdapter(app, env);
  await sockets.connect();
  app.useWebSocketAdapter(sockets);
  app.enableShutdownHooks();

  // A route without an access rule, or with the wrong one for its path, stops the app from starting.
  const problems = routeProblems(listRoutes(app));
  if (problems.length)
    throw new Error(`Refusing to start. Routes without the right access rule:\n${problems.join('\n')}`);
  if (env.NODE_ENV !== 'production') SwaggerModule.setup('api/docs', app, () => openApi(app));
  return env;
}

export function openApi(app: NestExpressApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle('Trip planner API').setVersion('1').addBearerAuth().build();
  return SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controller, method) => `${controller.replace(/Controller$/, '')}_${method}`,
  });
}
