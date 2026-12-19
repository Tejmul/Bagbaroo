/** Public configuration only. This project holds no secret. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const BUSINESS = process.env.NEXT_PUBLIC_BUSINESS_NAME || "Travel";
/** Shows the demo page. Only a set of buttons: the backend decides whether demo sign-in exists (SECURITY.md 3.1). */
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "true";
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
