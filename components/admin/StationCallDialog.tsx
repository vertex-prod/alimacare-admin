"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiSend } from "@/lib/client-api";
import { cn } from "@/lib/format";
import { RECEPTION_STATIONS } from "@/lib/stations";
import type { PatientListItem, PatientRow } from "@/lib/types";

/**
 * Call a patient waiting at reception to a station for the weight, height and
 * blood pressure check. The patient's ticket page shows the station and their
 * phone is alerted.
 */
export function StationCallDialog({
  patient,
  open,
  onClose,
  onChanged,
}: {
  patient: Pick<
    PatientListItem,
    "id" | "full_name" | "queue_number" | "reception_station"
  >;
  open: boolean;
  onClose: () => void;
  onChanged: (patient: PatientRow) => void;
}) {
  const toast = useToast();
  const [station, setStation] = useState<string>(
    patient.reception_station ?? RECEPTION_STATIONS[0]
  );
  const [busy, setBusy] = useState(false);

  const send = async (next: string | null) => {
    setBusy(true);

    try {
      const result = await apiSend<{ patient: PatientRow }>(
        `/api/admin/patients/${patient.id}/station`,
        "POST",
        { station: next }
      );

      toast.success(
        next
          ? `${patient.queue_number ?? patient.full_name} called to ${next}.`
          : `Call cancelled for ${patient.queue_number ?? patient.full_name}.`
      );
      onChanged(result.patient);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not call the patient.");
    } finally {
      setBusy(false);
    }
  };

  const alreadyCalled = Boolean(patient.reception_station);

  return (
    <Modal
      open={open}
      onClose={() => (busy ? undefined : onClose())}
      title={`Call ${patient.queue_number ?? "patient"} to a station`}
      description={`${patient.full_name} · weight, height and blood pressure check. The patient sees the station on their ticket and is alerted on their phone.`}
      size="sm"
      footer={
        <>
          {alreadyCalled ? (
            <Button
              variant="secondary"
              onClick={() => send(null)}
              disabled={busy}
              className="mr-auto text-red-dark"
            >
              Cancel call
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Back
          </Button>
          <Button onClick={() => send(station)} disabled={busy}>
            {busy ? "Calling…" : alreadyCalled ? "Call again" : "Call patient"}
          </Button>
        </>
      }
    >
      <div role="radiogroup" aria-label="Reception station" className="grid grid-cols-2 gap-2">
        {RECEPTION_STATIONS.map((item) => {
          const selected = station === item;

          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setStation(item)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left text-sm font-semibold transition-colors",
                selected
                  ? "border-medical-blue bg-medical-blue-light text-medical-blue-dark ring-1 ring-medical-blue/30"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
              )}
            >
              {item}
              {patient.reception_station === item ? (
                <span className="mt-0.5 block text-xs font-normal text-green-700">
                  Currently called
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
