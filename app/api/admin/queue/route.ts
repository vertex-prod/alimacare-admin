import { withAdmin } from "@/lib/api-route";
import { getAssessmentSummaries } from "@/lib/assessments";
import { json } from "@/lib/errors";
import { getQueue, todayManila } from "@/lib/patients";
import type { QueueResponse } from "@/lib/types";
import { optionalDate } from "@/lib/validation";

export async function GET(request: Request) {
  return withAdmin(request, async () => {
    const { searchParams } = new URL(request.url);
    const date = optionalDate(searchParams.get("date"), "Date") ?? todayManila();
    const patients = await getQueue(date);
    const assessments = await getAssessmentSummaries(
      patients.map((patient) => patient.id)
    );

    const body: QueueResponse = { date, patients, assessments };

    return json(body);
  });
}
