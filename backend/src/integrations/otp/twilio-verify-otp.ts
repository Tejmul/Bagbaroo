import { basicAuth, callProvider } from '../http.js';
import { OtpProvider } from './otp.provider.js';

/** Twilio Verify v2. Twilio generates, stores and expires the code; we never see it. */
export class TwilioVerifyOtp extends OtpProvider {
  private readonly base: string;
  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    serviceSid: string,
  ) {
    super();
    this.base = `https://verify.twilio.com/v2/Services/${serviceSid}`;
  }

  private post(path: string, form: Record<string, string>, accept: number[] = []) {
    return callProvider(
      'Twilio Verify',
      `${this.base}/${path}`,
      {
        method: 'POST',
        headers: { Authorization: basicAuth(this.accountSid, this.authToken) },
        body: new URLSearchParams(form),
      },
      accept,
    );
  }

  async send(phone: string) {
    await this.post('Verifications', { To: phone, Channel: 'sms' });
  }

  /** 404 means the code expired, was already used, or had too many attempts: all of them are "not correct". */
  async check(phone: string, code: string) {
    const { status, body } = await this.post('VerificationCheck', { To: phone, Code: code }, [404]);
    return status !== 404 && (body as { status?: string } | null)?.status === 'approved';
  }
}
