"use client";

import { useQuery } from "@tanstack/react-query";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { EmptyState, Loaded } from "@/components/ui/states";
import { PackageCard, packages } from "@/features/catalogue/cards";
import { PackageDetails } from "@/features/catalogue/package-details";
import { Promotions } from "@/features/catalogue/promotions";
import { api, take } from "@/lib/api/client";

/** V11: what travellers see, to read only. */
export function VendorCatalogue() {
  const home = useQuery({ queryKey: ["public", "home"], queryFn: () => take(api.GET("/api/v1/public/home")) });
  const list = useQuery({ queryKey: ["public", "packages"], queryFn: () => take(api.GET("/api/v1/public/packages")) });
  return (
    <>
      <PageHeader
        back={<BackLink href="/vendor/profile">Profile</BackLink>}
        title="Packages and offers"
        note="What travellers see now. The admin sets these."
      />
      <div className="grid gap-6">
        {home.data && <Promotions items={home.data.promotions.map((p) => ({ ...p, packageSlug: null }))} />}
        <Loaded query={list}>
          {({ items }) =>
            items.length ? (
              <div className={packages}>
                {items.map((p) => (
                  <PackageCard key={p.id} p={p} href={`/vendor/packages/${p.slug}`} />
                ))}
              </div>
            ) : (
              <EmptyState>No packages are published yet.</EmptyState>
            )
          }
        </Loaded>
      </div>
    </>
  );
}

export function VendorPackage({ slug }: { slug: string }) {
  const pack = useQuery({
    queryKey: ["public", "packages", slug],
    queryFn: () => take(api.GET("/api/v1/public/packages/{slug}", { params: { path: { slug } } })),
  });
  return (
    <div className="grid gap-4">
      <BackLink href="/vendor/packages">Packages and offers</BackLink>
      <Loaded query={pack}>{(p) => <PackageDetails p={p} />}</Loaded>
    </div>
  );
}
