import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminBookings } from "@/features/admin/bookings";

export const metadata: Metadata = { title: "Bookings" };

export default function Page() {
  return (
    <Suspense>
      <AdminBookings />
    </Suspense>
  );
}
