/** Every failed request becomes one of these. `message` is written by the backend for people to read. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly requestId = "",
    readonly retryAfter = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** Short enough to read out over the phone. */
  get reference() {
    return this.requestId.slice(0, 4).toUpperCase();
  }
  get missing() {
    return this.status === 404 || this.status === 403;
  }
}

export const offline = () =>
  new ApiError(0, "OFFLINE", "We could not reach the server. Check your connection and try again.");

interface Envelope {
  error?: { code?: string; message?: string; fields?: Record<string, string>; requestId?: string };
}

export async function toApiError(res: Response): Promise<ApiError> {
  const body = ((await res.json().catch(() => null)) as Envelope | null)?.error;
  return new ApiError(
    res.status,
    body?.code ?? "INTERNAL",
    body?.message ?? "Something went wrong on our side. Please try again.",
    body?.fields,
    body?.requestId ?? res.headers.get("X-Request-Id") ?? "",
    Number(res.headers.get("Retry-After") ?? 0),
  );
}

export const asApiError = (e: unknown): ApiError =>
  e instanceof ApiError ? e : new ApiError(0, "CLIENT", "Something went wrong on this page. Reload it and try again.");
