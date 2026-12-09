// Mirrors the enums and tables in alimacare_user/database/schema.sql.

export type AppointmentStatus =
  | "PENDING_RECEPTION"
  | "APPROVED"
  | "WAITING"
  | "CALLED"
  | "ONGOING"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "ARCHIVED";

export type AppointmentBookingStatus =
  | "BOOKED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface AppointmentListItem {
  id: string;
  reference: string;
  full_name: string;
  age: number;
  sex: string;
  contact_number: string;
  reason: string;
  doctor_id: string;
  doctor_name: string;
  department: string;
  room: string | null;
  scheduled_date: string;
  scheduled_time: string;
  status: AppointmentBookingStatus;
  priority_lane: PriorityLane;
  payment_type: PaymentType;
  allergies: string | null;
  notes: string | null;
  created_at: string;
}

export interface AppointmentsResponse {
  appointments: AppointmentListItem[];
  from: string;
  to: string;
}

export type RespondentRole = "self" | "guardian";

export type VisitPurpose = "consultation" | "diagnostic" | "emergency";

export type DoctorStatus =
  | "AVAILABLE"
  | "BUSY"
  | "ON_BREAK"
  | "OFF_DUTY"
  | "UNAVAILABLE";

/** 1 = most urgent, 5 = routine. Matches `patients.triage_level`. */
export type TriageLevel = 1 | 2 | 3 | 4 | 5;

export type AiAssessmentStatus =
  | "not_started"
  | "pending"
  | "completed"
  | "failed"
  | "needs_review";

export type ValidationStatus =
  | "PENDING"
  | "APPROVED"
  | "OVERRIDDEN"
  | "FLAGGED";

/** The latest stored assessment for a patient, ready for the admin UI. */
export interface AssessmentSummary {
  id: string;
  version: number;
  triageLevel: TriageLevel;
  /** Clinical department (e.g. "Cardiology"), not the OPD/LAB/ER ticket lane. */
  department: string | null;
  doctorId: string | null;
  doctorName: string | null;
  doctorRoom: string | null;
  doctorStatus: DoctorStatus | null;
  pendingAssignment: boolean;
  needsHumanReview: boolean;
  escalated: boolean;
  confidence: "low" | "medium" | "high" | null;
  /** `analysis_source` from the assessment: rules, ai, or a mix. */
  source: string;
  status: "completed" | "failed";
  errorDetail: string | null;
  reason: string;
  symptoms: string[];
  warningSigns: string[];
  recommendedAction: string | null;
  validationStatus: ValidationStatus | null;
  createdAt: string;
}

export type PriorityLane = "regular" | "senior_citizen" | "pwd" | "pregnant";

export type PaymentType = "cash" | "hmo" | "philhealth";

export type PatientSex = "Male" | "Female" | "Other";

export type CivilStatus =
  | "single"
  | "married"
  | "widowed"
  | "separated"
  | "other";

export type GuardianRelationship =
  | "parent"
  | "spouse"
  | "child"
  | "relative"
  | "other";

export type RoomPreference = "ward" | "semi_private" | "private" | "suite";

/** A row of `public.patients`, exactly as stored. */
export interface PatientRow {
  id: string;
  patient_id: string;
  respondent_role: RespondentRole;
  visit_purpose: VisitPurpose;
  full_name: string;
  identity_unknown: boolean;
  dob: string | null;
  age: number;
  sex: PatientSex;
  civil_status: CivilStatus | null;
  address: string | null;
  contact_number: string | null;
  chief_complaint: string;
  allergies: string | null;
  has_request_slip: boolean | null;
  priority_lane: PriorityLane;
  payment_type: PaymentType;
  hmo_provider: string | null;
  hmo_no: string | null;
  philhealth_pin: string | null;
  employer_name: string | null;
  room_preference: RoomPreference | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_number: string | null;
  guardian_full_name: string | null;
  guardian_relationship: GuardianRelationship | null;
  guardian_contact_number: string | null;
  guardian_id_type: string | null;
  signature_data: string | null;
  consent_given: boolean;
  /** OPD / LAB / ER ticket lane. */
  department: string;
  /** Clinical department recommended by triage (e.g. "Cardiology"). */
  clinical_department: string | null;
  triage_level: TriageLevel | null;
  ai_assessment_status: AiAssessmentStatus;
  status: AppointmentStatus;
  queue_number: string | null;
  queue_date: string | null;
  assigned_doctor: string | null;
  assigned_room: string | null;
  /** Station reception called the patient to for the vitals check. */
  reception_station: string | null;
  reception_called_at: string | null;
  /** Patient-sent: ARRIVED, RUNNING_LATE or READY. */
  presence_signal: string | null;
  patients_ahead: number | null;
  estimated_wait_minutes: number | null;
  called_time: string | null;
  consultation_start_time: string | null;
  completed_time: string | null;
  registration_datetime: string;
  created_at: string;
  updated_at: string;
}

/** The columns shown in lists (no signature or full PHI). */
export type PatientListItem = Pick<
  PatientRow,
  | "id"
  | "patient_id"
  | "full_name"
  | "identity_unknown"
  | "age"
  | "sex"
  | "visit_purpose"
  | "respondent_role"
  | "chief_complaint"
  | "priority_lane"
  | "payment_type"
  | "department"
  | "clinical_department"
  | "triage_level"
  | "ai_assessment_status"
  | "status"
  | "queue_number"
  | "queue_date"
  | "assigned_doctor"
  | "assigned_room"
  | "reception_station"
  | "reception_called_at"
  | "presence_signal"
  | "estimated_wait_minutes"
  | "called_time"
  | "consultation_start_time"
  | "completed_time"
  | "registration_datetime"
>;

export interface QueueEvent {
  id: number;
  patient_id: string;
  queue_number: string | null;
  status: AppointmentStatus;
  performed_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface AdminSession {
  username: string;
  expiresAt: number;
}

export interface StatusCounts {
  PENDING_RECEPTION: number;
  APPROVED: number;
  WAITING: number;
  CALLED: number;
  ONGOING: number;
  COMPLETED: number;
  CANCELLED: number;
  NO_SHOW: number;
  ARCHIVED: number;
}

export interface DepartmentSummary {
  code: string;
  total: number;
  active: number;
  pending: number;
  waiting: number;
  serving: number;
  completed: number;
}

export interface DashboardData {
  today: string;
  total: number;
  counts: StatusCounts;
  emergencies: number;
  priority: number;
  averageWaitMinutes: number | null;
  averageServiceMinutes: number | null;
  departments: DepartmentSummary[];
  recent: PatientListItem[];
  weekly: { date: string; label: string; visits: number }[];
}

export interface QueueResponse {
  date: string;
  patients: PatientListItem[];
  /** Latest assessment per patient id. */
  assessments: Record<string, AssessmentSummary>;
}

export interface PatientsResponse {
  patients: PatientListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PatientDetailResponse {
  patient: PatientRow;
  events: QueueEvent[];
  assessment: AssessmentSummary | null;
}

export interface DoctorOnDuty {
  id: string;
  fullName: string;
  specialty: string;
  department: string;
  acceptsPatients: boolean;
  emergencyAvailable: boolean;
  status: DoctorStatus;
  statusUpdatedAt: string | null;
  onDuty: boolean;
  shiftStartedAt: string | null;
  activeConsultations: number;
  queuedPatients: number;
  /** Optional consultation room from the doctor roster. */
  room: string | null;
}

/** A doctor login account created from the admin panel. */
export interface DoctorAccount {
  userId: string;
  doctorId: string | null;
  fullName: string;
  email: string | null;
  specialty: string;
  department: string;
  active: boolean;
  createdAt: string;
}

export interface DoctorAvailabilityCounts {
  total: number;
  onDuty: number;
  available: number;
  busy: number;
  onBreak: number;
  unavailable: number;
  offDuty: number;
}

export interface DoctorsResponse {
  doctors: DoctorOnDuty[];
  counts: DoctorAvailabilityCounts;
  generatedAt: string;
  shiftTrackingAvailable: boolean;
}
