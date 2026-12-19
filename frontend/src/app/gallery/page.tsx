import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Gallery } from "@/features/gallery/gallery";

export const metadata: Metadata = { title: "Component gallery", robots: { index: false } };

/** For people who build the website. It does not exist in production. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Gallery />
    </Suspense>
  );
}
