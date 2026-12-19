export abstract class BotCheck {
  abstract verify(token: string, ip: string): Promise<boolean>;
}

/** Passes everything except the literal token "fail", which lets tests exercise the refusal. */
export class FakeBotCheck extends BotCheck {
  async verify(token: string) {
    return token !== 'fail';
  }
}
