import { withAdmin } from "@/lib/api-route";
import { deactivateDoctorAccount } from "@/lib/doctor-accounts";
import { json } from "@/lib/errors";
import { requiredUuid } from "@/lib/validation";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  return withAdmin(
    request,
    async () => {
      const userId = requiredUuid((await params).userId, "Doctor account");

      await deactivateDoctorAccount(userId);

      return json({ ok: true });
    },
    { mutation: true }
  );
}
