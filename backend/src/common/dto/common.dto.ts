import { IsUUID } from 'class-validator';
import { Text } from './validators.js';

export class IdParam {
  @IsUUID()
  id: string;
}

export class MoneyDto {
  /** In the smallest unit (paise). */
  amount: number;
  currency: string;
}

export class UrlDto {
  url: string;
}

export class ReasonDto {
  @Text(500)
  reason: string;
}
