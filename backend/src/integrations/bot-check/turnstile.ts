import { callProvider } from '../http.js';
import { BotCheck } from './bot-check.js';

/** Cloudflare Turnstile. Tokens last five minutes and work once. */
export class Turnstile extends BotCheck {
  constructor(private readonly secret: string) {
    super();
  }
  async verify(token: string, ip: string) {
    if (!token || token.length > 2048) return false;
    const { body } = await callProvider(
      'Turnstile',
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: this.secret, response: token, remoteip: ip }),
      },
      [400],
    );
    return (body as { success?: boolean } | null)?.success === true;
  }
}
