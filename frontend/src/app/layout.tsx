import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/hanken-grotesk/wght.css";
import "@fontsource-variable/atkinson-hyperlegible-mono/index.css";
import "@/styles/globals.css";
import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { preconnect } from "react-dom";
import { Providers } from "@/components/layout/providers";
import { API_URL, BUSINESS } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: `${BUSINESS}: plan your trip`, template: `%s · ${BUSINESS}` },
  description: "Tell us where you would like to go and when. We plan the trip and send you a quotation.",
};
export const viewport: Viewport = { themeColor: "#0a1c1f" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Rendered per request, so that every script carries this request's nonce (src/proxy.ts).
  await connection();
  // The first request to the API and to the file host does not have to wait for a connection.
  for (const origin of [API_URL, ...(process.env.NEXT_PUBLIC_FILES_ORIGINS ?? "").split(" ")].filter(Boolean))
    preconnect(origin, { crossOrigin: "use-credentials" });
  return (
    <html lang="en-IN">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
