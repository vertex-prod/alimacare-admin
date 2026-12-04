import { DOCTOR_STATUS_LABELS } from "./labels";
import type { DoctorOnDuty, DoctorStatus, VisitPurpose } from "./types";

const STATUS_ORDER: Record<DoctorStatus, number> = {
  AVAILABLE: 0,
  BUSY: 1,
  ON_BREAK: 2,
  UNAVAILABLE: 3,
  OFF_DUTY: 4,
};

export function doctorMatchesPurpose(
  doctor: DoctorOnDuty,
  purpose: VisitPurpose
): boolean {
  if (!doctor.onDuty || !doctor.acceptsPatients) return false;

  return purpose === "emergency" ? doctor.emergencyAvailable : true;
}

export function isDoctorSelectable(doctor: DoctorOnDuty): boolean {
  return (
    doctor.onDuty &&
    (doctor.status === "AVAILABLE" || doctor.status === "BUSY")
  );
}

export function sortDoctors(a: DoctorOnDuty, b: DoctorOnDuty): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    a.department.localeCompare(b.department) ||
    a.fullName.localeCompare(b.fullName)
  );
}

export function doctorOptionLabel(doctor: DoctorOnDuty): string {
  const workload =
    doctor.queuedPatients > 0
      ? `${doctor.queuedPatients} queued`
      : doctor.activeConsultations > 0
        ? `${doctor.activeConsultations} in consult`
        : "no queue";

  return `${doctor.fullName} — ${doctor.specialty} · ${
    DOCTOR_STATUS_LABELS[doctor.status]
  } · ${workload}`;
}
