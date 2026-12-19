export abstract class OtpProvider {
  abstract send(phone: string): Promise<void>;
  abstract check(phone: string, code: string): Promise<boolean>;
}
