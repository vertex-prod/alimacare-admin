import "server-only";

import { DOCTOR_STATUSES } from "./labels";
import { getSupabaseAdmin } from "./supabase";
import type {
  AssessmentSummary,
  DoctorStatus,
  TriageLevel,
  ValidationStatus,
} from "./types";

const ASSESSMENT_COLUMNS =
  "id, patient_uuid, version, status, analysis_source, primary_symptoms, warning_signs, recommended_action, confidence, triage_level, classification_reason, recommended_department, recommended_doctor_id, pending_assignment, needs_human_review, escalated, error_detail, created_at";

interface AssessmentRow {
  id: string;
  patient_uuid: string;
  version: number;
  status: "completed" | "failed";
  analysis_source: string;
  primary_symptoms: string[] | null;
  warning_signs: string[] | null;
  recommended_action: string | null;
  confidence: "low" | "medium" | "high" | null;
  triage_level: number;
  classification_reason: string;
  recommended_department: string | null;
  recommended_doctor_id: string | null;
  pending_assignment: boolean;
  needs_human_review: boolean;
  escalated: boolean;
  error_detail: string | null;
  created_at: string;
}

interface ValidationRow {
  assessment_id: string;
  validation_status: ValidationStatus;
  final_level: number | null;
  final_department: string | null;
  final_doctor_id: string | null;
}

interface DoctorRow {
  id: string;
  full_name: string;
  /** Added by migration 007; absent on older databases. */
  room?: string | null;
}

interface AvailabilityRow {
  doctor_id: string;
  status: DoctorStatus;
}

function isMissingTable(error: { code?: string }): boolean {
  return error.code === "42P01" || error.code === "PGRST205";
}

function toTriageLevel(value: number): TriageLevel {
  return value >= 1 && value <= 5 ? (value as TriageLevel) : 3;
}

function toDoctorStatus(value: string | null | undefined): DoctorStatus | null {
  return DOCTOR_STATUSES.includes(value as DoctorStatus)
    ? (value as DoctorStatus)
    : null;
}

/**
 * Reads the latest AI assessment for each patient, plus the staff validation
 * and the recommended doctor. The patient app writes these rows after the
 * intake form is submitted; the admin panel only reads them.
 */
export async function getAssessmentSummaries(
  patientIds: string[]
): Promise<Record<string, AssessmentSummary>> {
  const ids = Array.from(new Set(patientIds.filter(Boolean)));

  if (!ids.length) return {};

  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("ai_assessments")
    .select(ASSESSMENT_COLUMNS)
    .in("patient_uuid", ids)
    .order("version", { ascending: false });

  if (error) {
    if (isMissingTable(error)) {
      console.warn("ai_assessments is not available:", error.message);
      return {};
    }

    throw error;
  }

  // Newest version per patient.
  const latest = new Map<string, AssessmentRow>();
  for (const row of (data ?? []) as AssessmentRow[]) {
    if (!latest.has(row.patient_uuid)) latest.set(row.patient_uuid, row);
  }

  if (!latest.size) return {};

  const assessmentIds = Array.from(latest.values(), (row) => row.id);

  const validationResult = await supabase
    .from("assessment_validations")
    .select(
      "assessment_id, validation_status, final_level, final_department, final_doctor_id"
    )
    .in("assessment_id", assessmentIds);

  if (validationResult.error && !isMissingTable(validationResult.error)) {
    console.warn(
      "Could not load assessment validations:",
      validationResult.error.message
    );
  }

  const validationByAssessment = new Map(
    ((validationResult.data ?? []) as ValidationRow[]).map((row) => [
      row.assessment_id,
      row,
    ])
  );

  // A staff override can point at a doctor the AI did not recommend, so both
  // ids must be resolved.
  const doctorIds = Array.from(
    new Set(
      [
        ...Array.from(latest.values(), (row) => row.recommended_doctor_id),
        ...Array.from(validationByAssessment.values(), (row) => row.final_doctor_id),
      ].filter((id): id is string => Boolean(id))
    )
  );

  const [doctorResult, availabilityResult] = await Promise.all([
    doctorIds.length
      ? supabase.from("doctors").select("*").in("id", doctorIds)
      : Promise.resolve({ data: [] as DoctorRow[], error: null }),
    doctorIds.length
      ? supabase
          .from("doctor_availability")
          .select("doctor_id, status")
          .in("doctor_id", doctorIds)
      : Promise.resolve({ data: [] as AvailabilityRow[], error: null }),
  ]);

  if (doctorResult.error) {
    console.warn("Could not load recommended doctors:", doctorResult.error.message);
  }

  if (availabilityResult.error) {
    console.warn(
      "Could not load doctor availability:",
      availabilityResult.error.message
    );
  }

  const doctorById = new Map(
    ((doctorResult.data ?? []) as DoctorRow[]).map((row) => [row.id, row])
  );
  const availabilityByDoctor = new Map(
    ((availabilityResult.data ?? []) as AvailabilityRow[]).map((row) => [
      row.doctor_id,
      row,
    ])
  );

  const summaries: Record<string, AssessmentSummary> = {};

  for (const [patientId, row] of latest) {
    const validation = validationByAssessment.get(row.id);
    const doctorId = validation?.final_doctor_id ?? row.recommended_doctor_id;
    const doctor = doctorId ? doctorById.get(doctorId) : undefined;
    const availability = doctorId
      ? availabilityByDoctor.get(doctorId)
      : undefined;

    summaries[patientId] = {
      id: row.id,
      version: row.version,
      triageLevel: toTriageLevel(validation?.final_level ?? row.triage_level),
      department: validation?.final_department ?? row.recommended_department,
      doctorId: doctorId ?? null,
      doctorName: doctor?.full_name ?? null,
      doctorRoom: doctor?.room ?? null,
      doctorStatus: toDoctorStatus(availability?.status),
      pendingAssignment: row.pending_assignment,
      needsHumanReview: row.needs_human_review,
      escalated: row.escalated,
      confidence: row.confidence,
      source: row.analysis_source,
      status: row.status,
      errorDetail: row.error_detail,
      reason: row.classification_reason,
      symptoms: row.primary_symptoms ?? [],
      warningSigns: row.warning_signs ?? [],
      recommendedAction: row.recommended_action,
      validationStatus: validation?.validation_status ?? null,
      createdAt: row.created_at,
    };
  }

  return summaries;
}

export async function getAssessmentSummary(
  patientId: string
): Promise<AssessmentSummary | null> {
  const summaries = await getAssessmentSummaries([patientId]);

  return summaries[patientId] ?? null;
}
