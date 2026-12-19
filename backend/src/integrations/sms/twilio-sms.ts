import { basicAuth, callProvider } from '../http.js';
import { SMS_TEMPLATES, SmsProvider, type SmsTemplate } from './sms.provider.js';

export class TwilioSms extends SmsProvider {
  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly messagingServiceSid: string,
  ) {
    super();
  }
  async send(phone: string, template: SmsTemplate, vars: { reference: string }) {
    await callProvider(
      'Twilio Messaging',
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: { Authorization: basicAuth(this.accountSid, this.authToken) },
        body: new URLSearchParams({
          To: phone,
          MessagingServiceSid: this.messagingServiceSid,
          Body: SMS_TEMPLATES[template](vars),
        }),
      },
    );
  }
}
