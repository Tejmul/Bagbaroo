import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is rendered per request because its Content-Security-Policy carries a fresh nonce (src/proxy.ts).
  poweredByHeader: false,
  reactStrictMode: true,
  redirects: async () => [{ source: "/vendor/sign-in", destination: "/sign-in?as=partner", permanent: false }],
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
