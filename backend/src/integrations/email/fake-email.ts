import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EmailProvider, renderEmail, type Email } from './email.provider.js';

/** Writes each email to .data/emails so links can be followed during development. */
export class FakeEmail extends EmailProvider {
  readonly sent: Email[] = [];
  constructor(
    private readonly businessName: string,
    private readonly writeFiles: boolean,
  ) {
    super();
  }
  async send(email: Email) {
    this.sent.push(email);
    if (!this.writeFiles) return;
    const dir = join('.data', 'emails');
    await mkdir(dir, { recursive: true });
    const slug = email.subject
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 60);
    await writeFile(
      join(dir, `${Date.now()}-${slug}.txt`),
      `To: ${email.to}\nSubject: ${email.subject}\n\n${renderEmail(email, this.businessName).text}`,
    );
  }
}
