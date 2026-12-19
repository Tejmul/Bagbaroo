import { Logger } from '@nestjs/common';
import { SMS_TEMPLATES, SmsProvider, type SmsTemplate } from './sms.provider.js';

export class FakeSms extends SmsProvider {
  private readonly logger = new Logger('FakeSms');
  readonly sent: { phone: string; text: string }[] = [];
  async send(phone: string, template: SmsTemplate, vars: { reference: string }) {
    const text = SMS_TEMPLATES[template](vars);
    this.sent.push({ phone, text });
    this.logger.log(`to ...${phone.slice(-4)}: ${text}`);
  }
}
