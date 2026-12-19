import "server-only";
import { API_URL } from "@/lib/config";

/**
 * Pages rendered on the server read the public endpoints here.
 * The welcome page shares one answer between visitors for half a minute. The catalogue asks every time (`fresh`),
 * so what the admin has just published is there at once.
 */
export async function publicGet<T>(path: string, fresh = false): Promise<T | null> {
  const res = await fetch(
    `${API_URL}/api/v1/public/${path}`,
    fresh ? { cache: "no-store" } : { next: { revalidate: 30 } },
  );
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`The backend answered ${res.status}`);
  return (await res.json()) as T;
}
