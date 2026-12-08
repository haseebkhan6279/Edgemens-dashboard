import { Suspense } from "react";
import { CustomersPage } from "@/components/customers/CustomersPage";

export default function Page() {
  return <Suspense><CustomersPage /></Suspense>;
}
