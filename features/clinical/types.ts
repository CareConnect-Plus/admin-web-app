import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Clinical Management's domain types (spec 0011), built from the wire types in
 * `lib/api/openapi.json`. Keys the API may leave empty are `| null`.
 */

/** Every key of `T` but the ones always sent. */
type Others<T, Sent extends keyof T> = Exclude<keyof T, Sent>;

/** One line of a record's history. */
export type Activity = Domain<Schema<"Activity">, "note" | "actorName">;

export const INCIDENT_STATUSES = ["OPEN", "UNDER_REVIEW", "RESOLVED"] as const;
export const INCIDENT_SEVERITIES = [
    "CRITICAL",
    "HIGH",
    "MEDIUM",
    "LOW",
] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];
export type IncidentRow = Domain<
    Schema<"IncidentRow">,
    Others<
        Schema<"IncidentRow">,
        "id" | "reference" | "status" | "escalated" | "overdue"
    >
>;
export type IncidentStatus = IncidentRow["status"];
export type Attachment = Domain<
    Schema<"Attachment">,
    "fileName" | "contentType"
>;
export type IncidentDetail = Domain<
    Schema<"IncidentDetail">,
    | "description"
    | "actionTaken"
    | "news2Score"
    | "signOffNote"
    | "signedOffByName"
    | "signedOffAt"
    | "safeguardingRef",
    {
        incident: IncidentRow;
        attachments: Attachment[];
        history: Activity[];
    }
>;
export type IncidentSummary = Domain<Schema<"LogSummary">>;

export type DoseRow = Domain<
    Schema<"DoseRow">,
    Others<Schema<"DoseRow">, "id" | "status">
>;
export type DoseStatus = DoseRow["status"];
export type BarcodeStatus = NonNullable<DoseRow["barcodeStatus"]>;
export type Interaction = Domain<
    Schema<"Interaction">,
    Others<Schema<"Interaction">, "id" | "status">
>;
export type DoseDetail = Domain<
    Schema<"DoseDetail">,
    "instructions" | "frequency" | "verificationMethod" | "barcodeIssue",
    {
        dose: DoseRow;
        /** Null when no warning was raised. */
        interaction: Interaction | null;
        history: Activity[];
    }
>;
export type EmarSummary = Domain<Schema<"EmarSummary">>;
export type InteractionInput = Input<Schema<"InteractionInput">>;
export type InteractionDecision = InteractionInput["decision"];

export type EwsRow = Domain<
    Schema<"EwsRow">,
    Others<Schema<"EwsRow">, "status" | "trend">
>;
export type EwsStatus = EwsRow["status"];
export type EwsComponent = Domain<
    Schema<"EwsComponent">,
    keyof Schema<"EwsComponent">
>;
export type EwsParameter = NonNullable<EwsComponent["parameter"]>;
export type EwsReading = Domain<
    Schema<"EwsReading">,
    "readAt" | "visitId" | "visitRef" | "submittedBy",
    { components: EwsComponent[] }
>;
export type EwsDetail = Domain<
    Schema<"EwsDetail">,
    never,
    {
        patient: EwsRow;
        /** Null when there is no reading in the last 90 days. */
        latest: EwsReading | null;
        /** Newest first, 60 at most. */
        history: EwsReading[];
    }
>;
export type ClinicalThresholds = Domain<
    Schema<"ClinicalThresholds">,
    "updatedBy" | "updatedAt"
>;
export type ThresholdInput = Input<Schema<"ThresholdInput">>;
export type EwsSummary = Domain<
    Schema<"EwsSummary">,
    never,
    { thresholds: ClinicalThresholds }
>;

export const REVIEW_CYCLES = [
    "TWO_WEEK",
    "MONTHLY",
    "QUARTERLY",
    "ANNUALLY",
] as const;
export type Review = Domain<
    Schema<"Review">,
    Others<Schema<"Review">, "id" | "overdueAfterDays" | "status">
>;
export type ReviewStatus = Review["status"];
export type ReviewCycle = NonNullable<Review["cycle"]>;
export type ReviewDetail = Domain<
    Schema<"ReviewDetail">,
    never,
    { review: Review; history: Activity[] }
>;
export type ReviewSummary = Domain<Schema<"ReviewSummary">>;
export type ReviewInput = Input<Schema<"ClinicalReviewInput">>;

export type Device = Domain<
    Schema<"Device">,
    Others<Schema<"Device">, "alerts" | "id" | "inactivityHours" | "status">
>;
export type ConnectionStatus = NonNullable<Device["connectionStatus"]>;
export type Biometrics = Domain<
    Schema<"Biometrics">,
    "patientId" | "consentStatus",
    { devices: Device[] }
>;
export type DeviceDetail = Domain<
    Schema<"DeviceDetail">,
    "consentStatus",
    { device: Device; history: Activity[] }
>;
