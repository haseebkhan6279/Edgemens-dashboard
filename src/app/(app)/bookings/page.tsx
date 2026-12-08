import { Suspense } from "react";
import { BookingsPage } from "@/components/bookings/BookingsPage";

export default function Page() {
  return <Suspense><BookingsPage /></Suspense>;
}
