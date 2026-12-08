import { Suspense } from "react";
import { CustomerProfile } from "@/components/customers/CustomerProfile";
import { ProfileSkeleton } from "@/components/customers/ProfileSkeleton";

export default function Page() {
  return <Suspense fallback={<ProfileSkeleton />}><CustomerProfile /></Suspense>;
}
