import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerModule } from 'nestjs-pino';
import { AuthGuard } from './common/auth/auth.guard.js';
import { CommonModule } from './common/common.module.js';
import { requestContext } from './common/context/request-context.js';
import { AllExceptionsFilter } from './common/errors/exception.filter.js';
import { globalValidation } from './common/errors/validation.js';
import { IpRateLimitGuard } from './common/rate-limit/ip-rate-limit.guard.js';
import { ENV, type Env } from './config/env.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { ChatModule } from './modules/chat/chat.module.js';
import { DestinationsModule } from './modules/destinations/destinations.module.js';
import { FilesModule } from './modules/files/files.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { JobsModule } from './modules/jobs/jobs.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ProbeWatch } from './modules/notifications/probe-watch.interceptor.js';
import { PackagesModule } from './modules/packages/packages.module.js';
import { PromotionsModule } from './modules/promotions/promotions.module.js';
import { QuotationsModule } from './modules/quotations/quotations.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { TodayModule } from './modules/today/today.module.js';
import { TripRequestsModule } from './modules/trip-requests/trip-requests.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { VendorsModule } from './modules/vendors/vendors.module.js';

@Module({
  imports: [
    CommonModule,
    IntegrationsModule,
    ScheduleModule.forRoot(),
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.NODE_ENV === 'test' ? 'silent' : 'info',
          genReqId: () => requestContext.get().requestId,
          // Only these fields are ever written: no headers, cookies, query values or bodies (SECURITY.md 12).
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              id: req.id,
              method: req.method,
              path: req.url.split('?')[0],
            }),
            res: (res: { statusCode: number }) => ({ status: res.statusCode }),
          },
          customLogLevel: (_req, res) => (res.statusCode >= 500 ? 'error' : 'info'),
        },
      }),
    }),
    AuditModule,
    SettingsModule,
    NotificationsModule,
    FilesModule,
    AuthModule,
    UsersModule,
    VendorsModule,
    DestinationsModule,
    PackagesModule,
    PromotionsModule,
    ChatModule,
    BookingsModule,
    QuotationsModule,
    TripRequestsModule,
    TodayModule,
    JobsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: IpRateLimitGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useFactory: globalValidation },
    { provide: APP_INTERCEPTOR, useClass: ProbeWatch },
  ],
})
export class AppModule {}
