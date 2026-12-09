import { after } from "next/server";

import { withAdmin } from "@/lib/api-route";
import { ApiError, json, readJsonBody } from "@/lib/errors";
import { notifyPatientApp } from "@/lib/notify-patient-app";
import { callToStation } from "@/lib/patients";
import { RECEPTION_STATIONS } from "@/lib/stations";
import { requiredUuid } from "@/lib/validation";

/**
 * Call a patient to a reception station (`{ "station": "Reception Station 2" }`)
 * or cancel the call (`{ "station": null }`).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdmin(
    request,
    async (session) => {
      const id = requiredUuid((await params).id, "Patient");
      const body = await readJsonBody(request);
      let station: string | null = null;

      if (body.station !== null) {
        if (
          typeof body.station !== "string" ||
          !(RECEPTION_STATIONS as readonly string[]).includes(body.station)
        ) {
          throw new ApiError(400, "Choose a valid station.");
        }
        station = body.station;
      }

      const patient = await callToStation(id, station, session.username);

      // Alert the patient's phone (push / SMS) through the patient app.
      if (station) after(() => notifyPatientApp());

      return json({ patient });
    },
    { mutation: true }
  );
}
