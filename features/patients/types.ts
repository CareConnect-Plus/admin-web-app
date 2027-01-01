import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * People & Care domain types, built from the wire schemas (spec 0005, spec
 * 0031). The contract marks each field it always sends; the rest can be null.
 * The care request types at the end are hand written: it has no endpoint yet.
 */

/** Every key of `T` except the ones the contract always sends. */
type Others<T, Sent extends keyof T> = Exclude<keyof T, Sent>;

export const PATIENT_STATUSES = [
    "AWAITING_ASSESSMENT",
    "CARE_PLAN_REQUIRED",
    "CARE_ACTIVE",
    "INACTIVE_CARE",
] as const satisfies readonly Schema<"PatientRow">["careStatus"][];
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export type Gender = Schema<"PatientInput">["gender"];

/** A person on a record. The patient endpoints give most people only a name. */
export type Person = {
    name: string;
    role?: string | null;
    avatarUrl?: string | null;
};

export type PatientSummary = Domain<Schema<"PatientSummary">>;
export type PatientRow = Domain<
    Schema<"PatientRow">,
    Others<Schema<"PatientRow">, "id">
>;
/** `careStatus` and `gender` stay open strings, as on the wire. */
export type PatientDetail = Domain<
    Schema<"PatientDetail">,
    Others<Schema<"PatientDetail">, "id">
>;
export type PatientInput = Input<Schema<"PatientInput">>;
export type PatientCreated = Domain<
    Schema<"PatientCreated">,
    "inviteExpiresAt" | "devInviteLink",
    { patient: PatientDetail }
>;

export type AssessmentInput = Input<Schema<"AssessmentInput">>;
export type AssessmentRow = Domain<
    Schema<"AssessmentRow">,
    "assessedOn" | "assessedByName",
    { data: AssessmentInput | null }
>;
export type AssessmentView = Domain<
    Schema<"AssessmentView">,
    "supervisorId" | "supervisorName" | "supervisorNotifiedAt",
    { assessment: AssessmentRow | null }
>;

export type CarePlanVersion = Domain<
    Schema<"CarePlanVersion">,
    "createdByName" | "updatedAt" | "approvedByName" | "approvedAt"
>;
export type PlanStatus = CarePlanVersion["status"];
export type PlanMedicationInput = Input<Schema<"PlanMedication">>;
export type CarePlanInput = Input<Schema<"CarePlanInput">>;
export type MobilitySupport = CarePlanInput["mobilitySupport"];
export type NamedUser = Domain<Schema<"NamedUser">, "fullName">;
export type CarePlanDetail = Domain<
    Schema<"CarePlanDetail">,
    "supervisorName" | "comparedWithVersion",
    { version: CarePlanVersion; plan: CarePlanInput; carers: NamedUser[] }
>;

/** `id` is null for a condition the patient chose in the app. */
export type Condition = Domain<
    Schema<"Condition">,
    Others<Schema<"Condition">, "id" | "name">,
    { id: string | null }
>;
export type Medication = Domain<
    Schema<"Medication">,
    Others<Schema<"Medication">, "id" | "name" | "status">
>;
export type Allergy = Domain<
    Schema<"Allergy">,
    Others<Schema<"Allergy">, "id" | "name">
>;
export type HealthStatus = Domain<
    Schema<"StatusView">,
    keyof Schema<"StatusView">
>;
/** A change the patient sent from the app. `proposed` has no typed shape. */
export type PatientUpdate = Domain<
    Schema<"ChangeRequest">,
    Others<Schema<"ChangeRequest">, "id" | "status" | "proposed">,
    { proposed: Record<string, unknown> | null }
>;
export type Activity = Domain<Schema<"Activity">, "note" | "actorName">;
export type HealthProfile = Domain<
    Schema<"HealthProfile">,
    never,
    {
        conditions: Condition[];
        medications: Medication[];
        allergies: Allergy[];
        status: HealthStatus;
        pendingUpdates: PatientUpdate[];
        history: Activity[];
    }
>;
export type ConditionInput = Input<Schema<"ConditionInput">>;
export type MedicationInput = Input<Schema<"MedicationInput">>;
export type AllergyInput = Input<Schema<"AllergyInput">>;
export type Severity = AllergyInput["severity"];
export type HealthStatusInput = Input<Schema<"PatientStatusInput">>;
export type ReviewInput = Input<Schema<"PatientReviewInput">>;
export type ReviewDecision = ReviewInput["decision"];

export type PatientDevice = Domain<
    Schema<"Device">,
    Others<Schema<"Device">, "alerts" | "id" | "inactivityHours" | "status">
>;
export type DeviceInput = Input<Schema<"DeviceInput">>;
export type DeviceType = DeviceInput["deviceType"];

export type PatientVisit = Domain<
    Schema<"VisitRow">,
    Others<Schema<"VisitRow">, "id" | "scheduledMinutes" | "status" | "carer">,
    { carer: Domain<Schema<"TenantOperationsPerson">, "avatarUrl"> | null }
>;
export type PatientDose = Domain<
    Schema<"DoseRow">,
    Others<Schema<"DoseRow">, "id" | "status">
>;

export type FamilyMember = Domain<
    Schema<"FamilyMember">,
    Others<Schema<"FamilyMember">, "id" | "status">
>;
export type FamilyInput = Input<Schema<"FamilyInput">>;
export type FamilyRelationship = FamilyInput["relationship"];

export type Consent = Domain<
    Schema<"Consent">,
    Others<Schema<"Consent">, "canWithdraw" | "required" | "status" | "title">
>;
export type ConsentEvent = Domain<
    Schema<"ConsentEvent">,
    Others<
        Schema<"ConsentEvent">,
        "createdAt" | "event" | "id" | "reference" | "title"
    >
>;
export type Consents = Domain<
    Schema<"Consents">,
    never,
    { consents: Consent[]; history: ConsentEvent[] }
>;
export type WithdrawInput = Input<Schema<"WithdrawInput">>;
export type WithdrawMethod = NonNullable<WithdrawInput["method"]>;

export type DischargeInput = Input<Schema<"DischargeInput">>;
export type DischargeReason = DischargeInput["reason"];

/* What the forms hold before it becomes a wire body. */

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
export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
export type Route = "ORAL" | "TOPICAL" | "INHALATION";
export type CareTask =
    | "MEDICATION"
    | "BIOMETRICS"
    | "MOBILITY"
    | "PERSONAL_CARE"
    | "COMPANIONSHIP"
    | "MEALS";
export type MobilityLevel = "INDEPENDENT" | "SOME" | "FULL" | "BED_BOUND";
export type CognitionLevel = "ORIENTED" | "OCCASIONAL" | "FREQUENT" | "SEVERE";

/** One medication in a care plan form. `id` is local, to tell rows apart. */
export type PlanDose = {
    id: string;
    name: string;
    dosage: string;
    route: string;
    frequency: string;
    times: string[];
    days: string[];
    instructions: string;
};

export type IntakeAllergy = {
    id: string;
    name: string;
    reaction: string;
    severity: Severity;
    notes: string;
};
export type IntakeMedication = {
    id: string;
    name: string;
    dosage: string;
    frequency: string;
    times: string[];
    days: string[];
};
/** What the Add Patient form sends to the health profile, after the patient. */
export type IntakeHealth = {
    conditions: string[];
    allergies: IntakeAllergy[];
    medications: IntakeMedication[];
};

/** STUB: care the patient, or family for them, asked for. No endpoint yet. */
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
