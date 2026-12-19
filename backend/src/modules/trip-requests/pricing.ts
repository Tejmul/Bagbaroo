export interface PriceRates {
  rateAdultNight3Star: number;
  rateAdultNight4Star: number;
  rateAdultNight5Star: number;
  rateChildNight: number;
  rateBreakfast: number;
  rateLunch: number;
  rateDinner: number;
}
export interface PriceChoices {
  nights: number;
  starRating: number;
  meals: readonly ('breakfast' | 'lunch' | 'dinner')[];
  adults: number;
  children: number;
}

/** The basic plan's price in paise (ARCHITECTURE.md section 10). Infants are free. Runs only here, on the server. */
export function basicPrice(r: PriceRates, c: PriceChoices): number {
  const adult = { 3: r.rateAdultNight3Star, 4: r.rateAdultNight4Star, 5: r.rateAdultNight5Star }[c.starRating];
  if (adult === undefined) throw new Error('unknown hotel category');
  const meal = { breakfast: r.rateBreakfast, lunch: r.rateLunch, dinner: r.rateDinner };
  const meals = [...new Set(c.meals)].reduce((sum, m) => sum + meal[m], 0);
  return c.nights * (c.adults * adult + c.children * r.rateChildNight) + c.nights * (c.adults + c.children) * meals;
}
