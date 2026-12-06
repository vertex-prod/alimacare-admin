import { withAdmin } from "@/lib/api-route";
import {
  APPOINTMENT_STATUS_VALUES,
  defaultAppointmentRange,
  listAppointments,
} from "@/lib/appointments";
import { ApiError, json } from "@/lib/errors";
import type { AppointmentsResponse } from "@/lib/types";
import { optionalDate, optionalEnum } from "@/lib/validation";

export async function GET(request: Request) {
  return withAdmin(request, async () => {
    const params = new URL(request.url).searchParams;
    const defaults = defaultAppointmentRange();
    const from = optionalDate(params.get("from"), "From date") ?? defaults.from;
    const to = optionalDate(params.get("to"), "To date") ?? defaults.to;

    if (from > to) {
      throw new ApiError(400, "From date must be on or before the to date.");
    }

    const status = optionalEnum(
      params.get("status"),
      APPOINTMENT_STATUS_VALUES,
      "Status"
    );

    const appointments = await listAppointments({ from, to, status });
    const body: AppointmentsResponse = { appointments, from, to };

    return json(body);
  });
}
