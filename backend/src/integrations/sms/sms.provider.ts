/** Fixed wording only: Indian telecom rules require every SMS to match a registered template. */
export const SMS_TEMPLATES = {
  newDateNeeded: (v: { reference: string }) => `Trip ${v.reference}: please choose a new travel date in the app.`,
  quotationReady: (v: { reference: string }) =>
    `Trip ${v.reference}: your quotation is ready. Open the app to view it.`,
  quotationExpiring: (v: { reference: string }) =>
    `Trip ${v.reference}: your quotation expires in a few hours. Open the app to decide.`,
  bookingConfirmed: (v: { reference: string }) =>
    `Trip ${v.reference} is confirmed. Open the app to chat about your trip.`,
} as const;

export type SmsTemplate = keyof typeof SMS_TEMPLATES;

export abstract class SmsProvider {
  abstract send(phone: string, template: SmsTemplate, vars: { reference: string }): Promise<void>;
}
