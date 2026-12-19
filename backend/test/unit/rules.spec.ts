import { describe, expect, it } from 'vitest';
import { maskContacts } from '../../src/common/masking/masking.js';
import { formatDateTime, formatMoney } from '../../src/common/time/time.js';
import { dateState, instantIsOpen, type AvailabilityFacts } from '../../src/modules/destinations/availability.js';
import { findVendorIdentifiers } from '../../src/modules/quotations/vendor-identifiers.js';
import { basicPrice } from '../../src/modules/trip-requests/pricing.js';

describe('basic price', () => {
  const rates = {
    rateAdultNight3Star: 100,
    rateAdultNight4Star: 200,
    rateAdultNight5Star: 400,
    rateChildNight: 50,
    rateBreakfast: 10,
    rateLunch: 20,
    rateDinner: 30,
  };
  it.each([
    [{ nights: 1, starRating: 3, meals: [], adults: 1, children: 0 }, 100],
    [{ nights: 3, starRating: 4, meals: ['breakfast', 'dinner'], adults: 2, children: 1 }, 3 * (400 + 50) + 3 * 3 * 40],
    [{ nights: 2, starRating: 5, meals: ['breakfast', 'breakfast'], adults: 1, children: 0 }, 820],
  ] as const)('%j costs %i', (choices, price) => expect(basicPrice(rates, choices)).toBe(price));
});

describe('availability', () => {
  const facts: AvailabilityFacts = {
    now: new Date('2027-02-10T20:00:00Z'),
    timezone: 'Asia/Kolkata',
    minimumNoticeHours: 72,
    maxTripsPerStartDate: 2,
    blocked: new Set(['2027-02-20']),
    starting: new Map([
      ['2027-02-21', 2],
      ['2027-02-22', 1],
    ]),
  };
  it('uses the calendar of the destination, not of the server', () => {
    // 20:00 UTC on the 10th is already 01:30 on the 11th in India, so 72 hours later is the 14th.
    expect(dateState('2027-02-13', facts)).toBe('closed');
    expect(dateState('2027-02-14', facts)).toBe('open');
  });
  it('knows closed, full and open', () =>
    expect(['2027-02-20', '2027-02-21', '2027-02-22'].map((d) => dateState(d, facts))).toEqual([
      'closed',
      'full',
      'open',
    ]));
  it('counts the notice to the hour', () => {
    expect(instantIsOpen(new Date('2027-02-13T19:59:00Z'), facts)).toBe(false);
    expect(instantIsOpen(new Date('2027-02-13T20:01:00Z'), facts)).toBe(true);
    expect(instantIsOpen(new Date('2035-01-01T00:00:00Z'), facts)).toBe(false);
  });
});

describe('hiding contact details', () => {
  it.each([
    'call 9876543210',
    'call +91 98765 43210',
    '98-76-54-32-10',
    '(987) 654-3210',
    '９８７６５４３２１０',
    '९८७६५४३२१०',
    'nine eight seven six five four three two one zero',
    'a.b+c@mail.example.com',
    'me (at) mail (dot) com',
    'see https://x.example/a',
    'www.mysite.in',
    'mysite.travel',
    'insta: meera_k',
    'find me @meera.k',
    '98\u200b765\u200b43210',
  ])('hides "%s"', (text) => expect(maskContacts(text).text).toContain('[hidden]'));
  it.each([
    'Pick-up at 06:30 on 14 Feb 2027',
    'Room 1204, floor 12',
    'It costs ₹1,38,500 in total',
    'From 14-02-2027 to 18-02-2027',
    'Flight AI 2431 at gate 14',
    'We are 2 adults and 3 kids aged 4, 7 and 9',
    'Sunset at Baga. Day 2: Fort Aguada',
    'Lunch at noon.\nMeet at Panjim. We leave in the evening',
  ])('leaves "%s" alone', (text) => expect(maskContacts(text)).toEqual({ text, kinds: [] }));
});

describe('finding a vendor in a quotation', () => {
  const vendor = {
    companyName: 'Sea Breeze',
    contactPerson: 'Anita D',
    contactPhone: '+919811100001',
    email: 'a@sea.example',
  };
  it('ignores case and spacing', () =>
    expect(findVendorIdentifiers('stay with SEA   BREEZE, 98111-00001', [vendor])).toEqual(
      expect.arrayContaining(['Sea Breeze', '+919811100001']),
    ));
  it('finds nothing in ordinary text', () =>
    expect(findVendorIdentifiers('Day 1: Baga beach. Total ₹85,000 for 5 nights.', [vendor])).toEqual([]));
});

it('writes dates and money one way', () => {
  expect(formatDateTime(new Date('2027-02-14T01:00:00Z'), 'Asia/Kolkata')).toBe('14 Feb 2027, 06:30 (IST)');
  expect(formatMoney(13_850_000, 'INR')).toBe('₹1,38,500');
});
