import { z } from 'zod';

const key32 = z
  .string()
  .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 random bytes, base64-encoded');
const flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().default(4000),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    FRONTEND_ORIGINS: z
      .string()
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.url().refine((u) => new URL(u).origin === u, 'must be an exact origin, without a path')).min(1)),
    JWT_SECRET: z.string().refine((v) => Buffer.byteLength(v) >= 32, 'must be at least 32 bytes'),
    TOTP_ENCRYPTION_KEY: key32,
    ADMIN_EMAIL: z.email(),
    OTP_PROVIDER: z.enum(['twilio', 'fake']),
    OTP_DEV_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
    SMS_PROVIDER: z.enum(['twilio', 'fake']).default('fake'),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    TWILIO_VERIFY_SERVICE_SID: z.string().optional(),
    TWILIO_MESSAGING_SERVICE_SID: z.string().optional(),
    EMAIL_PROVIDER: z.enum(['resend', 'fake']),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().min(3),
    STORAGE_PROVIDER: z.enum(['r2', 'local']),
    LOCAL_STORAGE_DIR: z.string().default('.data/files'),
    LOCAL_STORAGE_PORT: z.coerce.number().int().default(4001),
    /** Where the local file server is reached from outside, on a test server. */
    LOCAL_STORAGE_PUBLIC_URL: z
      .url()
      .refine((u) => new URL(u).origin === u, 'must be an exact origin, without a path')
      .optional(),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_PRIVATE_BUCKET: z.string().optional(),
    R2_PUBLIC_BUCKET: z.string().optional(),
    R2_PUBLIC_BASE_URL: z.url().optional(),
    BOT_CHECK_PROVIDER: z.enum(['turnstile', 'fake']),
    TURNSTILE_SECRET_KEY: z.string().optional(),
    CHROMIUM_PATH: z.string().min(1),
    BUSINESS_NAME: z.string().min(1).default('Travel'),
    JOBS_ENABLED: flag.default(true),
    /** The stand-in providers may run in production mode here. Made-up data only (SECURITY.md 3.1). */
    TEST_SERVER: flag,
    /** Sign-in without a code, for the demo page on a developer's computer (SECURITY.md 3.1). */
    DEMO_LOGIN: flag,
  })
  .superRefine((env, ctx) => {
    const need = (when: boolean, keys: (keyof typeof env)[]) => {
      if (!when) return;
      for (const k of keys)
        if (!env[k]) ctx.addIssue({ code: 'custom', path: [k], message: 'is required by the chosen provider' });
    };
    need(env.OTP_PROVIDER === 'twilio', ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VERIFY_SERVICE_SID']);
    need(env.OTP_PROVIDER === 'fake', ['OTP_DEV_CODE']);
    need(env.SMS_PROVIDER === 'twilio', ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_MESSAGING_SERVICE_SID']);
    need(env.EMAIL_PROVIDER === 'resend', ['RESEND_API_KEY']);
    need(env.STORAGE_PROVIDER === 'r2', [
      'R2_ACCOUNT_ID',
      'R2_ACCESS_KEY_ID',
      'R2_SECRET_ACCESS_KEY',
      'R2_PRIVATE_BUCKET',
      'R2_PUBLIC_BUCKET',
      'R2_PUBLIC_BASE_URL',
    ]);
    need(env.BOT_CHECK_PROVIDER === 'turnstile', ['TURNSTILE_SECRET_KEY']);

    if (env.DEMO_LOGIN && env.OTP_PROVIDER !== 'fake')
      ctx.addIssue({
        code: 'custom',
        path: ['DEMO_LOGIN'],
        message: 'is only for setups where sign-in codes are fake',
      });

    if (env.NODE_ENV === 'production') {
      const unsafe = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
      // The owner may open the demo to testers on a test server, and nowhere else in production (SECURITY.md 3.1).
      if (env.DEMO_LOGIN && !env.TEST_SERVER) unsafe('DEMO_LOGIN', 'demo sign-in must never be on in production');
      if (env.TEST_SERVER) {
        // The stand-ins are allowed here and nowhere else in production, each with what makes it usable from outside.
        if (env.OTP_DEV_CODE && /^(\d)\1{5}$|^123456$/.test(env.OTP_DEV_CODE))
          unsafe('OTP_DEV_CODE', 'a test server needs a code of its own, not a development one');
        if (env.STORAGE_PROVIDER === 'local' && !env.LOCAL_STORAGE_PUBLIC_URL?.startsWith('https://'))
          unsafe('LOCAL_STORAGE_PUBLIC_URL', 'must be the https address of the file server on a test server');
      } else {
        if (env.OTP_PROVIDER === 'fake') unsafe('OTP_PROVIDER', 'the fake OTP must never run in production');
        if (env.OTP_DEV_CODE) unsafe('OTP_DEV_CODE', 'must not be set in production');
        if (env.SMS_PROVIDER === 'fake') unsafe('SMS_PROVIDER', 'must be a real provider in production');
        if (env.EMAIL_PROVIDER === 'fake') unsafe('EMAIL_PROVIDER', 'must be a real provider in production');
        if (env.STORAGE_PROVIDER === 'local') unsafe('STORAGE_PROVIDER', 'must be a real provider in production');
        if (env.BOT_CHECK_PROVIDER === 'fake') unsafe('BOT_CHECK_PROVIDER', 'must be a real provider in production');
      }
      if (env.FRONTEND_ORIGINS.some((o) => !o.startsWith('https://')))
        unsafe('FRONTEND_ORIGINS', 'must be https in production');
    }
  });

export type Env = z.infer<typeof schema>;
export const ENV = Symbol('ENV');

/** The app refuses to start on a missing, malformed or unsafe environment. Messages never contain values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const result = schema.safeParse(cleaned);
  if (result.success) return result.data;
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Refusing to start. Environment problems:\n${problems}`);
}
