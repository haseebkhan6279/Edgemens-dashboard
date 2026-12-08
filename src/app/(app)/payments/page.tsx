import { Suspense } from "react";
import { PaymentsPage } from "@/components/payments/PaymentsPage";

export default function Page() {
  return <Suspense><PaymentsPage /></Suspense>;
}
