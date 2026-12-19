import { randomUUID } from 'node:crypto';
import { callProvider } from '../http.js';
import { EmailProvider, renderEmail, type Email } from './email.provider.js';

export class ResendEmail extends EmailProvider {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly businessName: string,
  ) {
    super();
  }
  async send(email: Email) {
    await callProvider('Resend', 'https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
      },
      body: JSON.stringify({
        from: this.from,
        to: email.to,
        subject: email.subject,
        ...renderEmail(email, this.businessName),
      }),
    });
  }
}
