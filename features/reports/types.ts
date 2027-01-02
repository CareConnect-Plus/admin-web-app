import type { Domain, IsoDate, Schema } from "@/lib/api/types";

/* The Reports domain types (spec 0014). */

/* Satisfaction rating */

export type SatisfactionSummary = Domain<
    Schema<"SatisfactionSummary">,
    "averageRating" | "previousAverage",
    { from: IsoDate; to: IsoDate }
>;
/** One day's ratings. Days nobody rated may be left out. */
export type TrendPoint = Domain<
    Schema<"ReportTrendPoint">,
    "date" | "averageRating"
>;
export type Satisfaction = Domain<
    Schema<"Satisfaction">,
    never,
    /** The contract does not promise the summary, so it can be missing. */
    { summary?: SatisfactionSummary | null; trend: TrendPoint[] }
>;
export type CarerRating = Domain<
    Schema<"CarerRating">,
    "carerId" | "carerName" | "staffTypeName" | "averageRating"
>;
export type RatedVisit = Domain<
    Schema<"RatedVisit">,
    | "visitId"
    | "visitRef"
    | "scheduledStart"
    | "patientName"
    | "carerName"
    | "feedback"
    | "ratedAt"
>;

/* Operational & care: see `lib/careFields.ts` for what each one sends. */

/** The report names the API takes in its path. */
export const CARE_REPORTS = [
    "visits",
    "carers",
    "outcomes",
    "missed-visits",
    "incidents",
] as const;
export type CareReport = (typeof CARE_REPORTS)[number];
