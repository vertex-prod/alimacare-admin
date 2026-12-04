import "server-only";

import { ApiError } from "./errors";
import { getSupabaseAdmin } from "./supabase";
import type { DoctorAccount } from "./types";
import { isValidEmail } from "./validation";

const MAX_NAME = 120;
const MAX_EMAIL = 254;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

export interface CreateDoctorAccountInput {
  fullName: string;
  email: string;
  password: string;
  specialty: string;
  department: string;
}

interface StaffProfileRow {
  user_id: string;
  full_name: string;
  doctor_id: string | null;
  active: boolean;
  created_at: string;
}

interface DoctorRow {
  id: string;
  specialty: string;
  department: string;
  active: boolean;
}

function clean(value: string, label: string, max: number): string {
  const text = value.trim();

  if (!text) throw new ApiError(400, `${label} is required.`);
  if (text.length > max) {
    throw new ApiError(400, `${label} must be ${max} characters or fewer.`);
  }

  return text;
}

/**
 * Creates a doctor login in one transaction-like flow: a Supabase Auth user
 * (email + password), the `doctors` roster row, and the linked `staff_profiles`
 * row. Everything is rolled back if a later step fails, so a partial account is
 * never left behind.
 */
export async function createDoctorAccount(
  input: CreateDoctorAccountInput
): Promise<DoctorAccount> {
  const fullName = clean(input.fullName, "Full name", MAX_NAME);
  const email = clean(input.email, "Email", MAX_EMAIL).toLowerCase();
  const specialty = clean(input.specialty, "Specialty", MAX_NAME);
  const department = clean(input.department, "Department", MAX_NAME);
  const password = input.password;

  if (!isValidEmail(email)) {
    throw new ApiError(400, "Enter a valid email address.");
  }

  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    throw new ApiError(
      400,
      `Password must be ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`
    );
  }

  const supabase = getSupabaseAdmin();

  const { data: created, error: userError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (userError || !created.user) {
    if (/already|registered|exists/i.test(userError?.message ?? "")) {
      throw new ApiError(409, "An account with this email already exists.");
    }

    throw new ApiError(500, "Could not create the login credentials.");
  }

  const userId = created.user.id;

  const rollbackUser = async () => {
    await supabase.auth.admin.deleteUser(userId);
  };

  const { data: doctor, error: doctorError } = await supabase
    .from("doctors")
    .insert({
      full_name: fullName,
      specialty,
      department,
      active: true,
      accepts_patients: true,
    })
    .select("id")
    .single();

  if (doctorError || !doctor) {
    await rollbackUser();

    if (doctorError?.code === "23505") {
      throw new ApiError(409, "A doctor with this name is already registered.");
    }

    throw new ApiError(500, "Could not create the doctor profile.");
  }

  const doctorId = (doctor as { id: string }).id;

  const { error: profileError } = await supabase.from("staff_profiles").insert({
    user_id: userId,
    full_name: fullName,
    role: "DOCTOR",
    doctor_id: doctorId,
    active: true,
  });

  if (profileError) {
    await supabase.from("doctors").delete().eq("id", doctorId);
    await rollbackUser();
    throw new ApiError(500, "Could not finish creating the doctor account.");
  }

  return {
    userId,
    doctorId,
    fullName,
    email,
    specialty,
    department,
    active: true,
    createdAt: new Date().toISOString(),
  };
}

/** All doctor accounts, active or deactivated, with their login email. */
export async function listDoctorAccounts(): Promise<DoctorAccount[]> {
  const supabase = getSupabaseAdmin();

  const { data: profileData, error: profileError } = await supabase
    .from("staff_profiles")
    .select("user_id, full_name, doctor_id, active, created_at")
    .eq("role", "DOCTOR")
    .order("created_at", { ascending: false });

  if (profileError) {
    // A missing table just means no staff accounts exist yet.
    if (profileError.code === "42P01" || profileError.code === "PGRST205") {
      return [];
    }

    throw profileError;
  }

  const profiles = (profileData ?? []) as StaffProfileRow[];

  if (!profiles.length) return [];

  const doctorIds = profiles
    .map((profile) => profile.doctor_id)
    .filter((id): id is string => Boolean(id));

  const { data: doctorData, error: doctorError } = doctorIds.length
    ? await supabase
        .from("doctors")
        .select("id, specialty, department, active")
        .in("id", doctorIds)
    : { data: [], error: null };

  if (doctorError) throw doctorError;

  const doctorsById = new Map(
    ((doctorData ?? []) as DoctorRow[]).map((doctor) => [doctor.id, doctor])
  );

  return Promise.all(
    profiles.map(async (profile) => {
      const doctor = profile.doctor_id
        ? doctorsById.get(profile.doctor_id)
        : undefined;
      const { data: user } = await supabase.auth.admin.getUserById(
        profile.user_id
      );

      return {
        userId: profile.user_id,
        doctorId: profile.doctor_id,
        fullName: profile.full_name,
        email: user?.user?.email ?? null,
        specialty: doctor?.specialty ?? "",
        department: doctor?.department ?? "",
        active: profile.active && (doctor?.active ?? true),
        createdAt: profile.created_at,
      };
    })
  );
}

/**
 * Revokes access without deleting history. Deletes would null out historical
 * `doctor_id` references in assessments, so accounts are deactivated instead.
 */
export async function deactivateDoctorAccount(userId: string): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { data: profile, error } = await supabase
    .from("staff_profiles")
    .select("doctor_id, role")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;

  if (!profile || (profile as { role: string }).role !== "DOCTOR") {
    throw new ApiError(404, "Doctor account not found.");
  }

  const doctorId = (profile as { doctor_id: string | null }).doctor_id;

  // Revoke the login first; the roster flags are secondary.
  const { error: profileError } = await supabase
    .from("staff_profiles")
    .update({ active: false })
    .eq("user_id", userId);

  if (profileError) throw profileError;

  if (doctorId) {
    const { error: doctorError } = await supabase
      .from("doctors")
      .update({ active: false, accepts_patients: false })
      .eq("id", doctorId);

    if (doctorError) throw doctorError;
  }
}
