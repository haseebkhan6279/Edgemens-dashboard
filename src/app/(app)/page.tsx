import { Dashboard } from "@/components/dashboard/Dashboard";
import { SimpleHome } from "@/components/simple/SimpleHome";
import { SIMPLE_MODE } from "@/lib/simple";

export default function HomePage() {
  return SIMPLE_MODE ? <SimpleHome /> : <Dashboard />;
}
