import type { Metadata } from "next";
import { Suspense } from "react";

import { AppointmentsView } from "@/components/admin/AppointmentsView";
import { PageLoading } from "@/components/ui/Loading";

export const metadata: Metadata = { title: "Appointments" };

export default function AdminAppointmentsPage() {
  // AppointmentsView defaults the range to today's date, so it renders per
  // request instead of being frozen into the prerendered shell.
  return (
    <Suspense fallback={<PageLoading />}>
      <AppointmentsView />
    </Suspense>
  );
}
