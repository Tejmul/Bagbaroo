import { Global, Module, type Provider } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { BotCheck, FakeBotCheck } from './bot-check/bot-check.js';
import { Turnstile } from './bot-check/turnstile.js';
import { EmailProvider } from './email/email.provider.js';
import { FakeEmail } from './email/fake-email.js';
import { ResendEmail } from './email/resend-email.js';
import { FakeOtp } from './otp/fake-otp.js';
import { OtpProvider } from './otp/otp.provider.js';
import { TwilioVerifyOtp } from './otp/twilio-verify-otp.js';
import { ManualPayment, PaymentProvider } from './payments/payment.provider.js';
import { ChromiumPdf, PdfRenderer } from './pdf/pdf-renderer.js';
import { FakeSms } from './sms/fake-sms.js';
import { SmsProvider } from './sms/sms.provider.js';
import { TwilioSms } from './sms/twilio-sms.js';
import { LocalStorage } from './storage/local-storage.js';
import { R2Storage } from './storage/r2-storage.js';
import { StorageProvider } from './storage/storage.provider.js';

// The environment check guarantees that every value a chosen provider needs is present.
const fromEnv = <T>(token: abstract new (...args: never[]) => T, make: (env: Env) => T): Provider => ({
  provide: token,
  inject: [ENV],
  useFactory: make,
});

const providers: Provider[] = [
  fromEnv(OtpProvider, (e) =>
    e.OTP_PROVIDER === 'twilio'
      ? new TwilioVerifyOtp(e.TWILIO_ACCOUNT_SID!, e.TWILIO_AUTH_TOKEN!, e.TWILIO_VERIFY_SERVICE_SID!)
      : new FakeOtp(e.OTP_DEV_CODE!),
  ),
  fromEnv(SmsProvider, (e) =>
    e.SMS_PROVIDER === 'twilio'
      ? new TwilioSms(e.TWILIO_ACCOUNT_SID!, e.TWILIO_AUTH_TOKEN!, e.TWILIO_MESSAGING_SERVICE_SID!)
      : new FakeSms(),
  ),
  fromEnv(EmailProvider, (e) =>
    e.EMAIL_PROVIDER === 'resend'
      ? new ResendEmail(e.RESEND_API_KEY!, e.EMAIL_FROM, e.BUSINESS_NAME)
      : new FakeEmail(e.BUSINESS_NAME, e.NODE_ENV === 'development' || e.TEST_SERVER),
  ),
  fromEnv(BotCheck, (e) =>
    e.BOT_CHECK_PROVIDER === 'turnstile' ? new Turnstile(e.TURNSTILE_SECRET_KEY!) : new FakeBotCheck(),
  ),
  fromEnv(StorageProvider, (e) =>
    e.STORAGE_PROVIDER === 'r2'
      ? new R2Storage({
          accountId: e.R2_ACCOUNT_ID!,
          accessKeyId: e.R2_ACCESS_KEY_ID!,
          secretAccessKey: e.R2_SECRET_ACCESS_KEY!,
          privateBucket: e.R2_PRIVATE_BUCKET!,
          publicBucket: e.R2_PUBLIC_BUCKET!,
          publicBaseUrl: e.R2_PUBLIC_BASE_URL!,
        })
      : new LocalStorage(e.LOCAL_STORAGE_DIR, e.LOCAL_STORAGE_PORT, e.FRONTEND_ORIGINS, e.LOCAL_STORAGE_PUBLIC_URL),
  ),
  { provide: PdfRenderer, useClass: ChromiumPdf },
  { provide: PaymentProvider, useClass: ManualPayment },
];

@Global()
@Module({
  providers,
  exports: [OtpProvider, SmsProvider, EmailProvider, BotCheck, StorageProvider, PdfRenderer, PaymentProvider],
})
export class IntegrationsModule {}
