import { withAdmin } from "@/lib/api-route";
import {
  APPOINTMENT_STATUS_VALUES,
  updateAppointmentStatus,
} from "@/lib/appointments";
import { json, readJsonBody } from "@/lib/errors";
import { hasOwn, optionalString, parseEnum, requiredUuid } from "@/lib/validation";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdmin(
    request,
    async () => {
      const id = requiredUuid((await params).id, "Appointment");
      const body = await readJsonBody(request);
      const status = parseEnum(
        body.status,
        APPOINTMENT_STATUS_VALUES,
        "Status"
      );
      const notes = hasOwn(body, "notes")
        ? optionalString(body.notes, "Notes", 500)
        : undefined;
      const appointment = await updateAppointmentStatus(id, status, notes);

      return json({ appointment });
    },
    { mutation: true }
  );
}
