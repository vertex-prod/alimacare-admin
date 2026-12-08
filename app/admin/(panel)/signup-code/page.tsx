import type { Metadata } from "next";

import { SignupCodeView } from "@/components/admin/SignupCodeView";

export const metadata: Metadata = { title: "Receptionist sign-up" };

export default function AdminSignupCodePage() {
  return <SignupCodeView />;
}
