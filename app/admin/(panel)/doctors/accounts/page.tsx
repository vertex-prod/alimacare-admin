import type { Metadata } from "next";

import { DoctorAccountsView } from "@/components/admin/DoctorAccountsView";

export const metadata: Metadata = { title: "Doctor accounts" };

export default function AdminDoctorAccountsPage() {
  return <DoctorAccountsView />;
}
