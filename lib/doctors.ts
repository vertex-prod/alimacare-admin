import "server-only";

import { sortDoctors } from "./doctor-rules";
import { DOCTOR_STATUSES } from "./labels";
import { getSupabaseAdmin } from "./supabase";
import type {
  DoctorAvailabilityCounts,
  DoctorOnDuty,
  DoctorStatus,
  DoctorsResponse,
} from "./types";

const DOCTOR_COLUMNS =
  "id, full_name, specialty, department, accepts_patients, emergency_available";

interface DoctorRow {
  id: string;
  full_name: string;
  specialty: string;
  department: string;
  accepts_patients: boolean;
  emergency_available: boolean;
}

interface AvailabilityRow {
  doctor_id: string;
  status: DoctorStatus;
  status_updated_at: string | null;
}

interface ShiftRow {
  doctor_id: string;
  started_at: string;
}

interface WorkloadRow {
  doctor_id: string;
  active_consultations: number;
  queued_patients: number;
}

function countDoctors(doctors: DoctorOnDuty[]): DoctorAvailabilityCounts {
  const onDuty = doctors.filter((doctor) => doctor.onDuty);

  return {
    total: doctors.length,
    onDuty: onDuty.length,
    available: onDuty.filter((doctor) => doctor.status === "AVAILABLE").length,
    busy: onDuty.filter((doctor) => doctor.status === "BUSY").length,
    onBreak: onDuty.filter((doctor) => doctor.status === "ON_BREAK").length,
    unavailable: onDuty.filter((doctor) => doctor.status === "UNAVAILABLE")
      .length,
    offDuty: doctors.filter((doctor) => !doctor.onDuty).length,
  };
}

/**
 * Live doctor availability for the admin panel. An open shift is the source of
 * truth for "on duty"; the availability row supplies the working status.
 */
export async function getDoctorAvailability(): Promise<DoctorsResponse> {
  const supabase = getSupabaseAdmin();

  const [doctorResult, availabilityResult, shiftResult, workloadResult] =
    await Promise.all([
      supabase
        .from("doctors")
        .select(DOCTOR_COLUMNS)
        .eq("active", true)
        .order("department", { ascending: true })
        .order("full_name", { ascending: true }),
      supabase
        .from("doctor_availability")
        .select("doctor_id, status, status_updated_at"),
      supabase
        .from("doctor_shifts")
        .select("doctor_id, started_at")
        .is("ended_at", null)
        .order("started_at", { ascending: false }),
      supabase.rpc("doctor_workload"),
    ]);

  if (doctorResult.error) throw doctorResult.error;
  if (availabilityResult.error) throw availabilityResult.error;
  if (workloadResult.error) throw workloadResult.error;

  const shiftTrackingAvailable = !shiftResult.error;

  if (
    shiftResult.error &&
    shiftResult.error.code !== "42P01" &&
    shiftResult.error.code !== "PGRST205"
  ) {
    throw shiftResult.error;
  }

  const availabilityByDoctor = new Map(
    ((availabilityResult.data ?? []) as AvailabilityRow[]).map((row) => [
      row.doctor_id,
      row,
    ])
  );

  const shiftByDoctor = new Map<string, ShiftRow>();
  for (const shift of (shiftResult.data ?? []) as ShiftRow[]) {
    if (!shiftByDoctor.has(shift.doctor_id)) {
      shiftByDoctor.set(shift.doctor_id, shift);
    }
  }

  const workloadByDoctor = new Map(
    ((workloadResult.data ?? []) as WorkloadRow[]).map((row) => [
      row.doctor_id,
      row,
    ])
  );

  const doctors = ((doctorResult.data ?? []) as DoctorRow[])
    .map((doctor): DoctorOnDuty => {
      const shift = shiftByDoctor.get(doctor.id) ?? null;
      const availability = availabilityByDoctor.get(doctor.id);
      const onDuty = shift !== null;
      const reportedStatus = availability?.status;
      const status: DoctorStatus = !onDuty
        ? "OFF_DUTY"
        : reportedStatus && DOCTOR_STATUSES.includes(reportedStatus)
          ? reportedStatus
          : "AVAILABLE";
      const workload = workloadByDoctor.get(doctor.id);

      return {
        id: doctor.id,
        fullName: doctor.full_name,
        specialty: doctor.specialty,
        department: doctor.department,
        acceptsPatients: doctor.accepts_patients,
        emergencyAvailable: doctor.emergency_available,
        status,
        statusUpdatedAt: availability?.status_updated_at ?? null,
        onDuty,
        shiftStartedAt: shift?.started_at ?? null,
        activeConsultations: workload?.active_consultations ?? 0,
        queuedPatients: workload?.queued_patients ?? 0,
      };
    })
    .sort(sortDoctors);

  return {
    doctors,
    counts: countDoctors(doctors),
    generatedAt: new Date().toISOString(),
    shiftTrackingAvailable,
  };
}
