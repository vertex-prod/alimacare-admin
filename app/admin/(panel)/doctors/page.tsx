import type { Metadata } from "next";

import { DoctorsView } from "@/components/admin/DoctorsView";

export const metadata: Metadata = { title: "Doctors on duty" };

export default function AdminDoctorsPage() {
  return <DoctorsView />;
}
