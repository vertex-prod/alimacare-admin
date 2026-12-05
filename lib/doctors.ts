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

// `*` keeps the endpoint working before migration 007 adds `room`.
const DOCTOR_COLUMNS = "*";

interface DoctorRow {
  id: string;
  full_name: string;
  specialty: string;
  department: string;
  accepts_patients: boolean;
  emergency_available: boolean;
  room?: string | null;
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

interface ScheduleRow {
  doctor_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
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
 * Live doctor availability for the admin panel. A doctor is on duty when they
 * have an open time-in shift or the current Asia/Manila time falls inside their
 * duty schedule. The schedule is the same source the patient app uses to
 * recommend a doctor, so a recommendation stays selectable. The availability
 * row supplies the working status (available, busy, on break...).
 */
export async function getDoctorAvailability(): Promise<DoctorsResponse> {
  const supabase = getSupabaseAdmin();

  const [
    doctorResult,
    availabilityResult,
    shiftResult,
    scheduleResult,
    workloadResult,
  ] = await Promise.all([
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
    supabase
      .from("doctor_schedules")
      .select("doctor_id, weekday, start_time, end_time"),
    supabase.rpc("doctor_workload"),
  ]);

  if (doctorResult.error) throw doctorResult.error;
  if (availabilityResult.error) throw availabilityResult.error;
  if (workloadResult.error) throw workloadResult.error;

  // Shift tracking is optional: a missing table or grant must not take the
  // whole panel down.
  const shiftTrackingAvailable = !shiftResult.error;

  if (shiftResult.error) {
    console.warn(
      `Shift tracking unavailable (${shiftResult.error.code ?? "unknown"}): ${
        shiftResult.error.message
      }`
    );
  }

  if (scheduleResult.error) {
    console.warn(
      "Could not load doctor schedules:",
      scheduleResult.error.message
    );
  }

  const onDutyDoctors = new Set<string>();

  for (const shift of (shiftResult.data ?? []) as ShiftRow[]) {
    onDutyDoctors.add(shift.doctor_id);
  }

  const schedulesByDoctor = new Map<string, ScheduleRow[]>();

  for (const row of (scheduleResult.data ?? []) as ScheduleRow[]) {
    const list = schedulesByDoctor.get(row.doctor_id) ?? [];
    list.push(row);
    schedulesByDoctor.set(row.doctor_id, list);
  }

  const now = new Date();

  for (const [doctorId, schedules] of schedulesByDoctor) {
    if (isOnDutySchedule(schedules, now)) onDutyDoctors.add(doctorId);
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
      const onDuty = onDutyDoctors.has(doctor.id);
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
        room: doctor.room ?? null,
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

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":");

  return Number(hours) * 60 + Number(minutes);
}

/** Current weekday (0 = Sunday) and minutes since midnight in Asia/Manila. */
function manilaClock(now: Date): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    get("weekday")
  );

  return {
    weekday,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/** Mirrors the schedule check the patient app uses for recommendations. */
function isOnDutySchedule(schedules: ScheduleRow[], now: Date): boolean {
  const { weekday, minutes } = manilaClock(now);

  return schedules.some((schedule) => {
    const start = toMinutes(schedule.start_time);
    const end = toMinutes(schedule.end_time);

    if (schedule.weekday === weekday) {
      return start < end ? minutes >= start && minutes < end : minutes >= start;
    }

    // Overnight windows (e.g. 22:00-06:00) run past midnight.
    const previousDay = (weekday + 6) % 7;

    return schedule.weekday === previousDay && end < start && minutes < end;
  });
}
