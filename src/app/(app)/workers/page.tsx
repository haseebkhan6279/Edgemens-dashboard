import { Suspense } from "react";
import { SimpleWorkers } from "@/components/simple/SimpleWorkers";
import { WorkersPage } from "@/components/workers/WorkersPage";
import { SIMPLE_MODE } from "@/lib/simple";

export default function Page() {
  return <Suspense>{SIMPLE_MODE ? <SimpleWorkers /> : <WorkersPage />}</Suspense>;
}
