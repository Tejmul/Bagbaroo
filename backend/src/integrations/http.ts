/** A provider call with a time limit. Errors name the provider and status only, never the payload. */
export async function callProvider(
  name: string,
  url: string,
  init: RequestInit,
  accept: number[] = [],
): Promise<{ status: number; body: unknown }> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok && !accept.includes(res.status)) throw new Error(`${name} answered ${res.status}`);
  return { status: res.status, body };
}

export const basicAuth = (user: string, password: string) =>
  `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;
