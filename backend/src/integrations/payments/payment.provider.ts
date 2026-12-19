/**
 * Money only ever moves from the user to the admin (motive.md rule 4).
 * Phase 6 adds a real provider behind this same interface. Until then the admin records payments by hand.
 */
export interface PaymentRequest {
  bookingId: string;
  amount: number;
  currency: string;
}

export abstract class PaymentProvider {
  abstract readonly online: boolean;
  abstract createPayment(request: PaymentRequest): Promise<{ redirectUrl: string }>;
  abstract verifyWebhook(
    rawBody: Buffer,
    signature: string,
  ): Promise<{ providerRef: string; bookingId: string; amount: number }>;
  abstract refund(providerRef: string, amount: number): Promise<void>;
}

export class ManualPayment extends PaymentProvider {
  readonly online = false;
  private unavailable(): never {
    throw new Error('Online payment is not enabled; payments are recorded by the admin');
  }
  createPayment = async () => this.unavailable();
  verifyWebhook = async () => this.unavailable();
  refund = async () => this.unavailable();
}
