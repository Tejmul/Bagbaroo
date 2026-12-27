import { NextResponse, type NextRequest } from "next/server";

const api = process.env.NEXT_PUBLIC_API_URL ?? "";
const socket = (process.env.NEXT_PUBLIC_SOCKET_URL || api).replace(/^http/, "ws");
const files = process.env.NEXT_PUBLIC_FILES_ORIGINS ?? "";
const botCheck = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? "https://challenges.cloudflare.com" : "";
const isDev = process.env.NODE_ENV === "development";

/** SECURITY.md section 10: scripts only from here, connections only to the API and the file hosts. */
function policy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${botCheck}${isDev ? " 'unsafe-eval'" : ""}`,
    // The dev server injects its own unmarked style tags; production does not.
    isDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' data: blob: ${files}`,
    "font-src 'self'",
    `connect-src 'self' ${api} ${socket} ${files}${isDev ? " ws://localhost:3100" : ""}`,
    `frame-src ${botCheck || "'none'"}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev || api.startsWith("http://") ? [] : ["upgrade-insecure-requests"]),
  ]
    .join("; ")
    .replace(/ {2,}/g, " ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = policy(nonce);
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (!isDev) response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return response;
}

export const config = {
  // Pages only. API calls passed on to the backend (next.config.ts) carry the backend's own headers.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
};
