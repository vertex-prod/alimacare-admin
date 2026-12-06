import "server-only";

import { ApiError } from "./errors";
import { getSupabaseAdmin } from "./supabase";
import { zonedDateString } from "./time";
import type {
  AppointmentBookingStatus,
  AppointmentListItem,
} from "./types";

export const APPOINTMENT_STATUS_VALUES: AppointmentBookingStatus[] = [
  "BOOKED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

const TRANSITIONS: Record<
  AppointmentBookingStatus,
  AppointmentBookingStatus[]
> = {
  BOOKED: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));

  return value.toISOString().slice(0, 10);
}

export function defaultAppointmentRange(): { from: string; to: string } {
  const today = zonedDateString(new Date(), "Asia/Manila");

  return { from: today, to: addDays(today, 30) };
}

export async function listAppointments(options: {
  from: string;
  to: string;
  status?: AppointmentBookingStatus | null;
}): Promise<AppointmentListItem[]> {
  let query = getSupabaseAdmin()
    .from("appointments")
    .select(
      "id, reference, full_name, age, sex, contact_number, reason, doctor_id, doctor_name, department, room, scheduled_date, scheduled_time, status, priority_lane, payment_type, allergies, notes, created_at"
    )
    .gte("scheduled_date", options.from)
    .lte("scheduled_date", options.to)
    .order("scheduled_date", { ascending: true })
    .order("scheduled_time", { ascending: true })
    .limit(500);

  if (options.status) query = query.eq("status", options.status);

  const { data, error } = await query;

  if (error) throw error;

  return (data ?? []) as AppointmentListItem[];
}

export async function updateAppointmentStatus(
  id: string,
  next: AppointmentBookingStatus,
  notes?: string | null
): Promise<AppointmentListItem> {
  const supabase = getSupabaseAdmin();
  const { data: current, error: fetchError } = await supabase
    .from("appointments")
    .select("id, status")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!current) throw new ApiError(404, "Appointment not found.");

  const status = current.status as AppointmentBookingStatus;

  if (!TRANSITIONS[status].includes(next)) {
    throw new ApiError(
      409,
      `Cannot change a ${status.toLowerCase()} appointment to ${next.toLowerCase()}.`
    );
  }

  const patch: Record<string, unknown> = { status: next };
  if (notes !== undefined) patch.notes = notes;

  const { data, error } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", id)
    .select(
      "id, reference, full_name, age, sex, contact_number, reason, doctor_id, doctor_name, department, room, scheduled_date, scheduled_time, status, priority_lane, payment_type, allergies, notes, created_at"
    )
    .single();

  if (error) throw error;

  return data as AppointmentListItem;
}
