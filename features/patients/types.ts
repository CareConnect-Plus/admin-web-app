import type { BarcodeStatus, EmarStatus } from "@/features/clinical/stubs/emar";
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

/** What the Add and Edit Patient forms save. */
export type PatientInput = {
    firstName: string;
    lastName: string;
    /** YYYY-MM-DD */
    birthDate: string;
    gender: Gender;
    email: string;
    phone: string;
    address: string;
    nin: string;
    contact: { name: string; relationship: string; phone: string };
    supervisor: Person;
    intakeNotes: string;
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

/** What the care plan form saves. */
export type CarePlanInput = {
    summary: string;
    personalCare: CareNeed[];
    personalCareNotes: string;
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
    diagnosedOn: string | null;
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
    severity: Severity;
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

export type PatientDose = {
    id: string;
    medication: string;
    visitRef: string;
    /** YYYY-MM-DD */
    date: string;
    givenAt: string | null;
    barcode: BarcodeStatus;
    carer: Person | null;
    status: EmarStatus;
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
    family: FamilyMember[];
    /** Newest first. The latest event of a type is its current state. */
    consents: PatientConsentEvent[];
    discharge: Discharge | null;
};
