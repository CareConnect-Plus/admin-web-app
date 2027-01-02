import type { Domain, Input, Schema } from "@/lib/api/types";

/* The organisation's compliance types (spec 0013), from the `/tenant/compliance` wire schemas. */

/** One consent event. `event` is what happened, `status` the consent's state now. */
export type ConsentRow = Domain<
    Schema<"ConsentRow">,
    | "patientId"
    | "patientName"
    | "patientCode"
    | "code"
    | "category"
    | "by"
    | "relationship"
    | "method"
>;
export type ConsentEvent = ConsentRow["event"];
export type ConsentStatus = ConsentRow["status"];
export type ConsentMethod = NonNullable<ConsentRow["method"]>;

export type ConsentRecord = Domain<
    Schema<"ConsentRecord">,
    "version" | "reason" | "processedBy" | "careStatus",
    { event: ConsentRow }
>;
export type PatientCareStatus = NonNullable<ConsentRecord["careStatus"]>;

/** The figures above the log. They cover the whole log, whatever the filters. */
export type ConsentSummary = Domain<Schema<"ConsentSummary">>;

/** One generated report. The API may send a scope or format the app does not know. */
export type ReportRun = Domain<
    Schema<"ReportRun">,
    "generatedAt" | "generatedByName" | "periodStart" | "periodEnd" | "format"
>;

export const REPORT_SCOPE_KEYS = [
    "CONSENT_EVENTS",
    "DATA_ACCESS_LOG",
    "INCIDENT_LOG",
] as const;
export type ReportScope = (typeof REPORT_SCOPE_KEYS)[number];

// The snapshot puts the scope words on the list as well as on its items, so
// the generated type of `scopes` is written out here.
export type ReportInput = Input<
    Schema<"ReportInput">,
    { scopes: ReportScope[] }
>;
export type ReportFormat = ReportInput["format"];
