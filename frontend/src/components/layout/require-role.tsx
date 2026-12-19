"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Loading } from "@/components/ui/states";
import type { Role } from "@/lib/api/types";
import { HOME, signInThenBack } from "@/lib/auth/redirects";
import { useSession } from "@/lib/auth/session";

/** Convenience only: it sends people to the right place. The backend refuses every request that is not theirs. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { status, profile } = useSession();
  const router = useRouter();
  const path = usePathname();
  const allowed = profile?.role === role;
  // A vendor who is not active yet, or no longer, has one page.
  const held = role === "vendor" && allowed && profile.vendorStatus !== "active" && path !== "/vendor/pending";

  useEffect(() => {
    if (status === "loading") return;
    if (!profile) router.replace(signInThenBack(role, path + window.location.search));
    else if (!allowed) router.replace(HOME[profile.role]);
    else if (held) router.replace("/vendor/pending");
  }, [status, profile, allowed, held, role, path, router]);

  if (allowed && !held) return children;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Loading />
    </div>
  );
}
