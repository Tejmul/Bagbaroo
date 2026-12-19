import type { RichDoc } from '../../common/rich-text/rich-text.js';
import type { AdminPackageDto, PackageDestinationDto, PublicPackageCardDto, PublicPackageDto } from './packages.dto.js';
import type { PackageRow } from './packages.repository.js';

const destinationOf = (r: PackageRow): PackageDestinationDto => ({
  id: r.destination.id,
  slug: r.destination.slug,
  name: r.destination.name,
  country: r.destination.country,
  scope: r.destination.scope,
});
const urlsOf = (r: PackageRow, urls: Map<string, string>) => r.imageFileIds.flatMap((id) => urls.get(id) ?? []);

export function toPackageCard(r: PackageRow, urls: Map<string, string>): PublicPackageCardDto {
  const rates = [r.rateAdultNight3Star, r.rateAdultNight4Star, r.rateAdultNight5Star].filter((n) => n > 0);
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    places: r.places,
    destination: destinationOf(r),
    imageUrl: urlsOf(r, urls)[0] ?? null,
    fromRate: { amount: rates.length ? Math.min(...rates) : 0, currency: r.currency },
  };
}

export const toPublicPackage = (r: PackageRow, urls: Map<string, string>): PublicPackageDto => ({
  ...toPackageCard(r, urls),
  imageUrls: urlsOf(r, urls),
  itinerary: r.itinerary as unknown as RichDoc,
  inclusions: r.inclusions as unknown as RichDoc,
  exclusions: r.exclusions as unknown as RichDoc,
});

export const toAdminPackage = (r: PackageRow, urls: Map<string, string>): AdminPackageDto => ({
  id: r.id,
  slug: r.slug,
  destination: destinationOf(r),
  title: r.title,
  summary: r.summary,
  places: r.places,
  itinerary: r.itinerary as unknown as RichDoc,
  inclusions: r.inclusions as unknown as RichDoc,
  exclusions: r.exclusions as unknown as RichDoc,
  images: r.imageFileIds.flatMap((fileId) => (urls.has(fileId) ? [{ fileId, url: urls.get(fileId)! }] : [])),
  currency: r.currency,
  rateAdultNight3Star: r.rateAdultNight3Star,
  rateAdultNight4Star: r.rateAdultNight4Star,
  rateAdultNight5Star: r.rateAdultNight5Star,
  rateChildNight: r.rateChildNight,
  rateBreakfast: r.rateBreakfast,
  rateLunch: r.rateLunch,
  rateDinner: r.rateDinner,
  status: r.status,
  featured: r.featured,
  updatedAt: r.updatedAt,
});
