import type { Metadata } from "next";
import { AdminBookingPage } from "@/features/admin/bookings";

export const metadata: Metadata = { title: "Booking" };

export default async function Page({ params }: PageProps<"/admin/bookings/[id]">) {
  return <AdminBookingPage id={(await params).id} />;
}
