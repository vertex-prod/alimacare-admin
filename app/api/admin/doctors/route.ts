import { withAdmin } from "@/lib/api-route";
import { doctorMatchesPurpose } from "@/lib/doctor-rules";
import { getDoctorAvailability } from "@/lib/doctors";
import { json } from "@/lib/errors";
import type { DoctorsResponse, VisitPurpose } from "@/lib/types";
import { optionalEnum, parseBoolean } from "@/lib/validation";

const PURPOSES: readonly VisitPurpose[] = [
  "consultation",
  "diagnostic",
  "emergency",
];

export async function GET(request: Request) {
  return withAdmin(request, async () => {
    const { searchParams } = new URL(request.url);
    const purpose = optionalEnum(
      searchParams.get("purpose"),
      PURPOSES,
      "Visit purpose"
    );
    const onDutyOnly = searchParams.has("onDuty")
      ? parseBoolean(searchParams.get("onDuty"))
      : false;

    const availability = await getDoctorAvailability();
    const doctors = availability.doctors.filter((doctor) => {
      if (onDutyOnly && !doctor.onDuty) return false;
      if (purpose && !doctorMatchesPurpose(doctor, purpose)) return false;

      return true;
    });

    const body: DoctorsResponse = { ...availability, doctors };

    return json(body);
  });
}
