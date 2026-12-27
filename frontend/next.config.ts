import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is rendered per request because its Content-Security-Policy carries a fresh nonce (src/proxy.ts).
  poweredByHeader: false,
  reactStrictMode: true,
  redirects: async () => [{ source: "/vendor/sign-in", destination: "/sign-in?as=partner", permanent: false }],
  // Without a domain of its own the website and the API are different sites, and the sign-in cookie only travels within
  // one. Then the browser calls this website and the call is passed on (ARCHITECTURE.md section 15, the test server).
  rewrites: async () =>
    process.env.API_PROXY_TARGET
      ? [{ source: "/api/v1/:path*", destination: `${process.env.API_PROXY_TARGET}/api/v1/:path*` }]
      : [],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
