import type { EmarStatus } from "@/features/clinical/stubs/emar";
import type {
    ConsentMethod,
    ConsentType,
} from "@/features/compliance/stubs/consent";

/*
 * Patient records until the contract has them (spec 0031). Shapes follow the
 * Figma People & Care frames, so expect them to change with the endpoints.
 */

export type PatientStatus =
    "CARE_ACTIVE" | "AWAITING_ASSESSMENT" | "CARE_PLAN_REQUIRED" | "INACTIVE";
export type Gender = "FEMALE" | "MALE";

export type Person = { name: string; role: string; avatarUrl: string | null };

export type ProofOfAddress = { name: string; sizeBytes: number };

/** What the Add and Edit Patient forms save on the patient. */
export type PatientInput = {
    firstName: string;
    lastName: string;
    /** YYYY-MM-DD */
    birthDate: string;
    gender: Gender;
    email: string;
    phone: string;
    address: string;
    /** A utility bill from the last 3 months. */
    proofOfAddress: ProofOfAddress | null;
    nin: string;
    contact: { name: string; relationship: string; phone: string };
    supervisor: Person;
    intakeNotes: string;
    canWalk: boolean;
    /** Empty when the patient can walk. */
    mobilityAids: string[];
    medicalInfo: string;
};

export type IntakeAllergy = {
    id: string;
    name: string;
    reaction: string;
    notes: string;
};
export type IntakeMedication = {
    id: string;
    name: string;
    dosage: string;
    frequency: string;
};
/** The part of the patient form that is kept on the health profile. */
export type IntakeHealth = {
    conditions: string[];
    allergies: IntakeAllergy[];
    medications: IntakeMedication[];
};

export type Assessment = {
    completedAt: string;
    mobility: string;
    personalCare: string;
    continence: string;
    environment: string;
    arrangement: string;
    accessibility: string;
    safeguarding: string;
    medications: { name: string; detail: string }[];
    allergies: { name: string; detail: string }[];
    medicationNotes: string;
    orientation: string;
    memory: string;
    communication: string;
};

export type VisitFrequency =
    "DAILY" | "WEEKLY" | "TWICE_WEEKLY" | "THREE_WEEKLY" | "CUSTOM";
export type VisitDuration = "60" | "90" | "120" | "150" | "180" | "CUSTOM";
export type CareNeed =
    | "BATHING"
    | "GROOMING"
    | "MEAL_ASSISTANCE"
    | "DRESSING"
    | "TOILETING"
    | "OTHER";
export type MobilitySupport = "INDEPENDENT" | "ASSISTANCE" | "FULL" | "OTHER";
export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
export type Route = "ORAL" | "TOPICAL" | "INHALATION";
export type DoseFrequency = "ONCE" | "TWICE" | "THREE_TIMES" | "AS_PRESCRIBED";

export type PlanMedication = {
    id: string;
    name: string;
    dosage: string;
    route: Route;
    frequency: DoseFrequency;
    /** HH:mm */
    time: string;
    instructions: string;
};

export type CareTask =
    | "MEDICATION"
    | "BIOMETRICS"
    | "MOBILITY"
    | "PERSONAL_CARE"
    | "COMPANIONSHIP"
    | "MEALS";

/** What the care plan form saves. */
export type CarePlanInput = {
    summary: string;
    personalCare: CareNeed[];
    personalCareNotes: string;
    tasks: CareTask[];
    mobility: MobilitySupport;
    mobilityNotes: string;
    dietary: string;
    frequency: VisitFrequency;
    days: Weekday[];
    duration: VisitDuration;
    startTime: string;
    endTime: string;
    carers: Person[];
    supervisor: Person;
    medications: PlanMedication[];
};

export type CarePlan = CarePlanInput & {
    version: number;
    status: "DRAFT" | "APPROVED";
    createdAt: string;
    createdBy: Person;
    approvedAt: string | null;
    approvedBy: Person | null;
};

export type Author = "CLINICIAN" | "PATIENT";
export type Severity = "LOW" | "MODERATE" | "HIGH";
type Authored = { id: string; author: Author; recordedAt: string };

export type Diagnosis = Authored & {
    name: string;
    notes: string;
};
export type Medication = Authored & {
    name: string;
    dosage: string;
    frequency: string;
    /** Known when the dose comes from the care plan. */
    time: string | null;
    route: Route | null;
    notes: string;
};
export type Allergy = Authored & {
    name: string;
    reaction: string;
    /** Null until a clinician sets it: the patient form does not ask. */
    severity: Severity | null;
    notes: string;
};
export type MobilityLevel = "INDEPENDENT" | "SOME" | "FULL" | "BED_BOUND";
export type CognitionLevel = "ORIENTED" | "OCCASIONAL" | "FREQUENT" | "SEVERE";
export type HealthStatus<Level> = {
    level: Level;
    author: Author;
    recordedAt: string;
    notes: string;
};
export type PatientDevice = {
    id: string;
    name: string;
    detail: string;
    /** Null until the first reading arrives. */
    lastSyncedAt: string | null;
};
/** A severity the patient sent in that differs from the clinical record. */
export type AllergyConflict = {
    allergyId: string;
    severity: Severity;
    reaction: string;
    by: string;
    at: string;
};

export type HealthProfile = {
    diagnoses: Diagnosis[];
    medications: Medication[];
    allergies: Allergy[];
    mobility: HealthStatus<MobilityLevel> | null;
    cognition: HealthStatus<CognitionLevel> | null;
    devices: PatientDevice[];
    conflict: AllergyConflict | null;
    updatedAt: string | null;
    updatedBy: Person | null;
};

export type PatientVisit = {
    ref: string;
    /** Scheduled start and end. */
    start: string;
    end: string;
    minutes: number | null;
    carer: Person;
    status: "COMPLETED" | "MISSED";
};

/** One medication on the eMAR, with how today's dose went. */
export type PatientDose = {
    id: string;
    medication: string;
    dosage: string;
    route: Route;
    frequency: DoseFrequency;
    /** HH:mm, one for each dose of the day. */
    times: string[];
    updatedBy: Person;
    status: EmarStatus;
};

/** Care the patient, or a family member for them, asked for in the app. */
export type CareRequest = {
    status: "PENDING" | "APPROVED" | "DECLINED";
    careType: string;
    needs: string[];
    frequency: VisitFrequency;
    days: Weekday[];
    /** HH:mm */
    startTime: string;
    endTime: string;
    submittedAt: string;
    /** "Uche Okonkwo (Self)" */
    submittedBy: string;
    decidedAt: string | null;
    decidedBy: Person | null;
    /** Why it was declined. */
    reason: string | null;
};

export type FamilyMember = {
    id: string;
    name: string;
    email: string;
    relationship: string;
    consent: "CAPTURED" | "PENDING";
    status: "REGISTERED" | "PENDING";
};

export type ConsentState = "GRANTED" | "WITHDRAWN" | "PENDING";
export type PatientConsentEvent = {
    ref: string;
    type: ConsentType;
    status: "GRANTED" | "WITHDRAWN";
    at: string;
    method: ConsentMethod;
    processedBy: string;
    reason?: string;
};

export type Discharge = {
    reason: string;
    /** YYYY-MM-DD */
    date: string;
    note: string;
};

export type Patient = PatientInput & {
    id: string;
    /** PC-000128 */
    code: string;
    status: PatientStatus;
    registeredAt: string;
    registeredBy: Person;
    notifiedAt: string;
    assessment: Assessment | null;
    /** Newest first. */
    carePlans: CarePlan[];
    health: HealthProfile;
    visits: PatientVisit[];
    doses: PatientDose[];
    /** Null when the patient was registered without asking for care. */
    careRequest: CareRequest | null;
    family: FamilyMember[];
    /** Newest first. The latest event of a type is its current state. */
    consents: PatientConsentEvent[];
    discharge: Discharge | null;
};
