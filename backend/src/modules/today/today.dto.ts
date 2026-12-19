export class TodayCountsDto {
  toFinalise: number;
  expiring: number;
  toConfirm: number;
  alerts: number;
}
export class TodayItemDto {
  kind: 'release' | 'finalise' | 'changes' | 'no_quotes' | 'expiring' | 'expired' | 'payment' | 'alert';
  /** Trip or booking code. Empty for a chat alert. */
  reference: string;
  destination: string;
  departAt: Date | null;
  timezone: string | null;
  people: number | null;
  detail: string;
  since: Date;
  requestId: string | null;
  bookingId: string | null;
  chatId: string | null;
}
export class TodayDto {
  counts: TodayCountsDto;
  /** The admin's move, oldest first. */
  queue: TodayItemDto[];
  /** Trips waiting for a vendor or a traveller. */
  waitingOnOthers: number;
}
