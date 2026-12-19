import { timingSafeEqual } from 'node:crypto';
import { OtpProvider } from './otp.provider.js';

/** Development only. The environment check refuses to start with this in production. */
export class FakeOtp extends OtpProvider {
  readonly sent: string[] = [];
  constructor(private readonly code: string) {
    super();
  }
  async send(phone: string) {
    this.sent.push(phone);
  }
  async check(_phone: string, code: string) {
    return code.length === this.code.length && timingSafeEqual(Buffer.from(code), Buffer.from(this.code));
  }
}
