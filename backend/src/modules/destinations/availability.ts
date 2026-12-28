import { DAY, HOUR, dateIn } from '../../common/time/time.js';

export type DateState = 'open' | 'closed' | 'full';

export interface AvailabilityFacts {
  now: Date;
  timezone: string;
  minimumNoticeHours: number;
  maxTripsPerStartDate: number | null;
  blocked: ReadonlySet<string>;
  /** Confirmed trips starting on each date. */
  starting: ReadonlyMap<string, number>;
}

/** ARCHITECTURE.md section 8, for a calendar date ("YYYY-MM-DD") at the destination. */
export function dateState(date: string, f: AvailabilityFacts): DateState {
  if (f.blocked.has(date)) return 'closed';
  // The whole day has to respect the notice period, so that a day the calendar offers works at any time of day.
  if (date <= dateIn(new Date(f.now.getTime() + f.minimumNoticeHours * HOUR - 1), f.timezone)) return 'closed';
  if (f.maxTripsPerStartDate !== null && (f.starting.get(date) ?? 0) >= f.maxTripsPerStartDate) return 'full';
  return 'open';
}

/** An exact moment is bookable when its date is open, which includes the notice period. */
export function instantIsOpen(departAt: Date, f: AvailabilityFacts): boolean {
  if (departAt.getTime() > f.now.getTime() + 3 * 365 * DAY) return false;
  return dateState(dateIn(departAt, f.timezone), f) === 'open';
}

export function datesOfMonth(month: string): string[] {
  const [year, m] = month.split('-').map(Number) as [number, number];
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}
