import type { AdminDestinationDto, PublicDestinationDto } from './destinations.dto.js';

export interface DestinationRow {
  id: string;
  slug: string;
  name: string;
  country: string;
  scope: 'domestic' | 'international';
  timezone: string;
  summary: string;
  imageFileId: string | null;
  active: boolean;
  maxTripsPerStartDate: number | null;
}

export const toPublicDestination = (r: DestinationRow, urls: Map<string, string>): PublicDestinationDto => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  country: r.country,
  scope: r.scope,
  timezone: r.timezone,
  summary: r.summary,
  imageUrl: (r.imageFileId && urls.get(r.imageFileId)) || null,
});

export const toAdminDestination = (
  r: DestinationRow & { _count: { packages: number; vendors: number } },
  urls: Map<string, string>,
): AdminDestinationDto => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  country: r.country,
  scope: r.scope,
  timezone: r.timezone,
  summary: r.summary,
  imageUrl: (r.imageFileId && urls.get(r.imageFileId)) || null,
  imageFileId: r.imageFileId,
  active: r.active,
  maxTripsPerStartDate: r.maxTripsPerStartDate,
  packages: r._count.packages,
  vendors: r._count.vendors,
});
