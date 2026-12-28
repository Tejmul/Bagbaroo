import { formatDateTime } from '../../common/time/time.js';
import type { SummaryLineDto } from './quotations.dto.js';

export interface SummaryFacts {
  reference: string;
  destination: { name: string; country: string; timezone: string } | null;
  departAt: Date | null;
  departureCity: string | null;
  nights: number | null;
  starRating: number | null;
  meals: string[];
  groupType: string | null;
  adults: number;
  children: number;
  infants: number;
  rooms: number;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The automatic "Trip summary" section, used by the PDF and by the page on screen.
 * It names no person, because the same lines are shown to vendors.
 */
export function tripSummary(r: SummaryFacts): SummaryLineDto[] {
  const people = [
    count(r.adults, 'adult', 'adults'),
    ...(r.children ? [count(r.children, 'child', 'children')] : []),
    ...(r.infants ? [count(r.infants, 'infant', 'infants')] : []),
  ];
  return [
    { label: 'Reference', value: r.reference },
    { label: 'Destination', value: r.destination ? `${r.destination.name}, ${r.destination.country}` : '' },
    { label: 'Arriving', value: r.departAt && r.destination ? formatDateTime(r.departAt, r.destination.timezone) : '' },
    { label: 'Leaving from', value: r.departureCity ?? '' },
    { label: 'Length', value: r.nights ? `${count(r.nights, 'night', 'nights')}, ${r.nights + 1} days` : '' },
    { label: 'Hotel', value: r.starRating ? `${r.starRating}-star, ${count(r.rooms, 'room', 'rooms')}` : '' },
    { label: 'Meals', value: r.meals.length ? capital(r.meals.join(', ')) : 'Not included' },
    { label: 'Travellers', value: `${people.join(', ')}${r.groupType ? ` (${r.groupType})` : ''}` },
  ].filter((l) => l.value);
}
