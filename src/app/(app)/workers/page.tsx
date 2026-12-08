import { Suspense } from "react";
import { WorkersPage } from "@/components/workers/WorkersPage";

export default function Page() {
  return <Suspense><WorkersPage /></Suspense>;
}
