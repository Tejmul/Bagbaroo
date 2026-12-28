import { parsePhoneNumberFromString } from "libphonenumber-js/mobile";
import type { Money } from "@/lib/api/types";

/** Every date and amount on screen goes through here (DESIGN.md section 11). */
export const INDIA = "Asia/Kolkata";

const parts = (at: string | Date, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-IN", { timeZone, hourCycle: "h23", ...options })
      .formatToParts(new Date(at))
      .map((p) => [p.type, p.value]),
  );
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 14 Feb 2027 */
export function date(at: string | Date, timeZone = INDIA) {
  const p = parts(at, timeZone, { day: "numeric", month: "numeric", year: "numeric" });
  return `${p.day} ${MONTHS[Number(p.month) - 1]} ${p.year}`;
}
/** 06:30 */
export function time(at: string | Date, timeZone = INDIA) {
  const p = parts(at, timeZone, { hour: "2-digit", minute: "2-digit" });
  return `${p.hour}:${p.minute}`;
}
/** IST, or GMT+8 where no common short name exists */
export const zoneName = (timeZone: string, at: string | Date = new Date()) => {
  const name = parts(at, timeZone, { timeZoneName: "short" }).timeZoneName;
  return name ?? timeZone;
};
/** 14 Feb 2027, 06:30 (IST) */
export const dateTime = (at: string | Date, timeZone = INDIA) =>
  `${date(at, timeZone)}, ${time(at, timeZone)} (${zoneName(timeZone, at)})`;
export const weekday = (at: string | Date, timeZone = INDIA, style: "short" | "long" = "short") =>
  parts(at, timeZone, { weekday: style }).weekday;

/** 14 Feb to 19 Feb 2027 */
export function dateRange(from: string, nights: number, timeZone = INDIA) {
  const start = date(from, timeZone);
  const end = date(new Date(new Date(from).getTime() + nights * 86_400_000), timeZone);
  const [, startYear] = start.split(/ (?=\d{4}$)/);
  return end.endsWith(startYear) ? `${start.replace(` ${startYear}`, "")} to ${end}` : `${start} to ${end}`;
}

/** A calendar day, "2027-02-14", which has no time zone of its own. */
export const day = (isoDay: string) => date(`${isoDay}T12:00:00Z`, "UTC");
export const longMonth = (month: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T12:00:00Z`),
  );
/** The calendar day an instant falls on in a place. */
export function isoDay(at: string | Date, timeZone: string) {
  const p = parts(at, timeZone, { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${p.year}-${p.month}-${p.day}`;
}
/** The instant when the clocks of a place show this day and time. */
export function instant(isoDate: string, hhmm: string, timeZone: string) {
  const asUtc = Date.parse(`${isoDate}T${hhmm}:00Z`);
  const offsetAt = (t: number) => Date.parse(`${isoDay(new Date(t), timeZone)}T${time(new Date(t), timeZone)}:00Z`) - t;
  const guess = asUtc - offsetAt(asUtc);
  return new Date(asUtc - offsetAt(guess)).toISOString();
}

/** ₹1,38,500 */
export function money({ amount, currency }: Money) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}
export const rupees = (paise: number) => money({ amount: paise, currency: "INR" });

/** 31h, or 25m in the last hour, or 3 days */
export function timeLeft(until: string | Date, now = Date.now()) {
  const minutes = Math.floor((new Date(until).getTime() - now) / 60_000);
  if (minutes <= 0) return null;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 72 ? `${hours}h` : `${Math.floor(hours / 24)} days`;
}
/** 3h ago */
export function ago(at: string | Date, now = Date.now()) {
  const minutes = Math.floor((now - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}h ago`;
  return `on ${date(at)}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const phone = (e164: string) => parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;

const MEALS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" } as const;
export const meals = (list: readonly (keyof typeof MEALS)[]) =>
  list.length
    ? (Object.keys(MEALS) as (keyof typeof MEALS)[])
        .filter((m) => list.includes(m))
        .map((m) => MEALS[m])
        .join(", ")
    : "No meals";
export const GROUPS = { family: "Family", friends: "Friends", couple: "Couple", solo: "Solo" } as const;
export const people = (t: { adults: number; children: number; infants: number }) =>
  [
    plural(t.adults, "adult"),
    t.children ? plural(t.children, "child", "children") : "",
    t.infants ? plural(t.infants, "infant") : "",
  ]
    .filter(Boolean)
    .join(", ");
/** Saturday 19 December */
export const longDate = (at: Date) => {
  const p = parts(at, INDIA, { weekday: "long", day: "numeric", month: "long" });
  return `${p.weekday} ${p.day} ${p.month}`;
};
