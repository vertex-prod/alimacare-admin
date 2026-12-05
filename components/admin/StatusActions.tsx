"use client";

import { useState } from "react";

import { DoctorPicker } from "@/components/admin/DoctorPicker";
import { TriageBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiSend } from "@/lib/client-api";
import {
  DOCTOR_STATUS_LABELS,
  STATUS_ACTION_LABELS,
  STATUS_LABELS,
  STATUS_TRANSITIONS,
} from "@/lib/labels";
import type {
  AppointmentStatus,
  AssessmentSummary,
  PatientListItem,
  PatientRow,
} from "@/lib/types";

type Target = Pick<
  PatientListItem,
  | "id"
  | "full_name"
  | "status"
  | "queue_number"
  | "assigned_doctor"
  | "assigned_room"
  | "visit_purpose"
>;

const DESTRUCTIVE: AppointmentStatus[] = ["CANCELLED", "NO_SHOW", "ARCHIVED"];

/** Statuses shown as the main button for each current status. */
const PRIMARY_NEXT: Partial<Record<AppointmentStatus, AppointmentStatus>> = {
  PENDING_RECEPTION: "APPROVED",
  APPROVED: "CALLED",
  WAITING: "CALLED",
  CALLED: "ONGOING",
  ONGOING: "COMPLETED",
};

function variantFor(status: AppointmentStatus, primary: boolean) {
  if (DESTRUCTIVE.includes(status)) return "secondary" as const;
  if (status === "COMPLETED") return "success" as const;
  return primary ? ("primary" as const) : ("secondary" as const);
}

export function StatusActions({
  patient,
  recommendation,
  onChanged,
  size = "sm",
  compact = false,
}: {
  patient: Target;
  /** Latest triage recommendation; prefills the approval and can be overridden. */
  recommendation?: AssessmentSummary | null;
  onChanged: (patient: PatientRow) => void;
  size?: "sm" | "md";
  /** Show only the main next step plus cancel/no-show. */
  compact?: boolean;
}) {
  const toast = useToast();
  const [pending, setPending] = useState<AppointmentStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [doctor, setDoctor] = useState("");
  const [room, setRoom] = useState("");
  const [roomTouched, setRoomTouched] = useState(false);

  const allowed = STATUS_TRANSITIONS[patient.status];
  const primary = PRIMARY_NEXT[patient.status];
  const actions = compact
    ? allowed.filter(
        (status) => status === primary || status === "NO_SHOW" || status === "CANCELLED"
      )
    : allowed;

  const open = (status: AppointmentStatus) => {
    setNotes("");
    setDoctor(patient.assigned_doctor ?? recommendation?.doctorName ?? "");
    setRoom(patient.assigned_room ?? recommendation?.doctorRoom ?? "");
    setRoomTouched(false);
    setPending(status);
  };

  const submit = async () => {
    if (!pending) return;

    setBusy(true);

    try {
      const body: Record<string, unknown> = { status: pending, notes };

      if (pending === "APPROVED" || pending === "CALLED") {
        body.assignedDoctor = doctor;
        body.assignedRoom = room;
      }

      const result = await apiSend<{ patient: PatientRow }>(
        `/api/admin/patients/${patient.id}/status`,
        "POST",
        body
      );

      let updated = result.patient;
      let started = false;

      // Entering "Now serving" starts the consultation immediately. The call
      // is kept as its own transition so the called timestamp and event remain
      // in the audit trail.
      if (
        pending === "CALLED" &&
        (patient.status === "APPROVED" || patient.status === "WAITING")
      ) {
        try {
          const next = await apiSend<{ patient: PatientRow }>(
            `/api/admin/patients/${patient.id}/status`,
            "POST",
            { status: "ONGOING", notes: "Auto-started when called" }
          );
          updated = next.patient;
          started = true;
        } catch (error) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Called, but could not start automatically."
          );
        }
      }

      toast.success(
        started
          ? `${patient.queue_number ?? patient.full_name}: called and started.`
          : `${patient.queue_number ?? patient.full_name}: ${STATUS_LABELS[pending]}.`
      );
      setPending(null);
      onChanged(updated);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status.");
    } finally {
      setBusy(false);
    }
  };

  if (!actions.length) return null;

  const needsAssignment = pending === "APPROVED" || pending === "CALLED";
  // Prefer what is actually on the patient row (AI or an earlier staff edit).
  const assignedDoctor = patient.assigned_doctor ?? recommendation?.doctorName ?? null;
  const assignedRoom = patient.assigned_room ?? recommendation?.doctorRoom ?? null;

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((status) => (
          <Button
            key={status}
            size={size}
            variant={variantFor(status, status === primary)}
            onClick={() => open(status)}
            className={DESTRUCTIVE.includes(status) ? "text-red-dark" : undefined}
          >
            {STATUS_ACTION_LABELS[status] ?? STATUS_LABELS[status]}
          </Button>
        ))}
      </div>

      <Modal
        open={pending !== null}
        onClose={() => (busy ? undefined : setPending(null))}
        title={
          pending
            ? `${STATUS_ACTION_LABELS[pending] ?? STATUS_LABELS[pending]} — ${
                patient.queue_number ?? ""
              }`
            : ""
        }
        description={`${patient.full_name} · ${STATUS_LABELS[patient.status]} → ${
          pending ? STATUS_LABELS[pending] : ""
        }`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={busy}>
              Back
            </Button>
            <Button
              variant={pending && DESTRUCTIVE.includes(pending) ? "danger" : "primary"}
              onClick={submit}
              disabled={busy}
            >
              {busy ? "Saving…" : "Confirm"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {needsAssignment && recommendation ? (
            <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
              <div className="flex flex-wrap items-center gap-1.5">
                <TriageBadge level={recommendation.triageLevel} />
                {recommendation.department ? (
                  <span className="font-medium text-gray-700">
                    {recommendation.department}
                  </span>
                ) : null}
                {recommendation.status === "failed" ? (
                  <span className="text-orange-dark">Rules-only triage</span>
                ) : null}
              </div>
              <p className="mt-1.5">
                {assignedDoctor ? (
                  <>
                    {patient.assigned_doctor ? "Assigned: " : "Recommended: "}
                    <span className="font-semibold text-gray-800">
                      {assignedDoctor}
                    </span>
                    {assignedRoom ? ` · ${assignedRoom}` : ""}.
                  </>
                ) : (
                  "No available doctor was found when the form was submitted. Assign one manually."
                )}
              </p>
              {recommendation.doctorStatus &&
              doctor === recommendation.doctorName &&
              !["AVAILABLE", "BUSY"].includes(recommendation.doctorStatus) ? (
                <p className="mt-1 text-orange-dark">
                  That doctor is{" "}
                  {DOCTOR_STATUS_LABELS[
                    recommendation.doctorStatus
                  ].toLowerCase()}{" "}
                  now. Pick an on-duty doctor.
                </p>
              ) : null}
              <p className="mt-1 text-gray-400">
                You can change the doctor and room before approving.
              </p>
            </div>
          ) : null}

          {needsAssignment ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <DoctorPicker
                purpose={patient.visit_purpose}
                value={doctor}
                onChange={(name, picked) => {
                  setDoctor(name);
                  if (!roomTouched) setRoom(picked?.room ?? "");
                }}
              />
              <FormField label="Room / counter">
                <Input
                  value={room}
                  onChange={(event) => {
                    setRoom(event.target.value);
                    setRoomTouched(true);
                  }}
                  maxLength={60}
                  placeholder="Room 3"
                />
              </FormField>
            </div>
          ) : null}
          <FormField label="Note (optional)" hint="Saved in the patient's status history.">
            <Textarea
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={300}
            />
          </FormField>
        </div>
      </Modal>
    </>
  );
}
