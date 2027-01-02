import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Finance's domain types (spec 0010), built from the wire types in
 * `lib/api/openapi.json`. Keys the API may leave empty are `| null`. It may
 * also leave them out, so read a number through `money` or `??`.
 */

/** Every key of `T` but the ones always sent. */
type Others<T, Sent extends keyof T> = Exclude<keyof T, Sent>;

/** One line of a record's history. */
export type Activity = Domain<Schema<"Activity">, "note" | "actorName">;

// --- Earnings settlement ---

export type Deduction = Domain<Schema<"Deduction">, "amount">;
export type EarningRow = Domain<
    Schema<"EarningRow">,
    Others<
        Schema<"EarningRow">,
        | "actualMinutes"
        | "capMinutes"
        | "payableMinutes"
        | "capped"
        | "deductions"
        | "status"
        | "payBandMissing"
    >,
    { deductions: Deduction[] }
>;
export type EarningStatus = EarningRow["status"];
export type FailureReason = NonNullable<EarningRow["failureReason"]>;
export type Dispute = Domain<
    Schema<"Dispute">,
    Others<Schema<"Dispute">, "reference">
>;
export type DisputeSource = NonNullable<Dispute["source"]>;
export type EarningDetail = Domain<
    Schema<"EarningDetail">,
    | "payoutId"
    | "payoutReference"
    | "payoutStatus"
    | "settledAt"
    | "visitClosedAt",
    {
        earning: EarningRow;
        /** Null unless the visit is disputed. */
        dispute: Dispute | null;
        history: Activity[];
    }
>;
export type EarningsSummary = Domain<
    Schema<"EarningsSummary">,
    Others<Schema<"EarningsSummary">, "visits">
>;
export type Calculation = Domain<
    Schema<"Calculation">,
    Others<Schema<"Calculation">, "payableMinutes" | "deductions">,
    { deductions: Deduction[] }
>;
export type ResolveInput = Input<Schema<"ResolveInput">>;
export type RecalculateInput = Input<Schema<"RecalculateInput">>;

// --- Payouts ---

export type PayoutRow = Domain<
    Schema<"PayoutRow">,
    Others<Schema<"PayoutRow">, "id" | "reference" | "status">
>;
export type PayoutStatus = PayoutRow["status"];
export type PayoutDetail = Domain<
    Schema<"PayoutDetail">,
    never,
    { payout: PayoutRow; visits: EarningRow[]; history: Activity[] }
>;
export type PayoutSummary = Domain<
    Schema<"PayoutSummary">,
    keyof Schema<"PayoutSummary">
>;
export type Skipped = Domain<Schema<"Skipped">, keyof Schema<"Skipped">>;
export type SkipReason = NonNullable<Skipped["reason"]>;
export type RunResult = Domain<
    Schema<"RunResult">,
    "periodEnd" | "total",
    { created: PayoutRow[]; skipped: Skipped[] }
>;
export type PayoutStatusInput = Input<Schema<"PayoutStatusInput">>;

// --- Direct debit ---

export type MandateRow = Domain<
    Schema<"MandateRow">,
    Others<Schema<"MandateRow">, "id" | "reference" | "status" | "createdAt">
>;
export type MandateStatus = MandateRow["status"];
export type Frequency = NonNullable<MandateRow["frequency"]>;
export type Collection = Domain<
    Schema<"Collection">,
    Others<Schema<"Collection">, "id" | "status" | "attempts">
>;
export type CollectionStatus = Collection["status"];
export type MandateDetail = Domain<
    Schema<"MandateDetail">,
    never,
    { mandate: MandateRow; collections: Collection[]; history: Activity[] }
>;
export type MandateSummary = Domain<
    Schema<"MandateSummary">,
    "collected" | "failed"
>;
export type Eligible = Domain<
    Schema<"Eligible">,
    Others<Schema<"Eligible">, "reference">
>;
export type EligibleList = Domain<
    Schema<"EligibleList">,
    "total",
    { mandates: Eligible[] }
>;
export type CollectionRun = Domain<Schema<"CollectionRun">, "total">;
export type MandateInput = Input<Schema<"MandateInput">>;
export type OutcomeInput = Input<Schema<"OutcomeInput">>;

// --- Invoices ---

export type InvoiceRow = Domain<
    Schema<"InvoiceRow">,
    Others<Schema<"InvoiceRow">, "id" | "reference" | "status" | "createdAt">
>;
export type InvoiceStatus = InvoiceRow["status"];
export type InvoiceItem = Domain<
    Schema<"InvoiceItem">,
    keyof Schema<"InvoiceItem">
>;
export type InvoiceDetail = Domain<
    Schema<"InvoiceDetail">,
    "recipient" | "recipientName" | "contactEmail" | "createdByName",
    { invoice: InvoiceRow; items: InvoiceItem[]; history: Activity[] }
>;
export type InvoiceSummary = Domain<
    Schema<"InvoiceSummary">,
    "outstanding" | "overdue" | "paid"
>;
export type InvoiceInput = Input<Schema<"InvoiceInput">>;
export type Recipient = InvoiceInput["recipient"];

// --- Pay bands ---

export type StaffTypeRef = Domain<Schema<"StaffTypeRef">>;
export type PayBand = Domain<
    Schema<"PayBand">,
    "hourlyRate" | "effectiveDate" | "createdByName" | "updatedAt",
    { staffTypes: StaffTypeRef[] }
>;
export type PayBandStatus = PayBand["status"];
export type StaffRate = Domain<
    Schema<"StaffRate">,
    Others<Schema<"StaffRate">, "current">
>;
export type PayBandDetail = Domain<
    Schema<"PayBandDetail">,
    "earningsPolicy",
    { payBand: PayBand; rateHistory: StaffRate[] }
>;
export type PayBandSummary = Domain<Schema<"PayBandSummary">>;
export type PayBandInput = Input<Schema<"PayBandInput">>;

// --- Deductions ---

export type Entry = Domain<Schema<"Entry">, keyof Schema<"Entry">>;
export type DeductionSet = Domain<
    Schema<"DeductionSet">,
    Others<Schema<"DeductionSet">, "id" | "entries" | "status" | "createdAt">,
    { entries: Entry[] }
>;
export type DeductionStatus = DeductionSet["status"];
export type DeductionDetail = Domain<
    Schema<"DeductionDetail">,
    never,
    { deduction: DeductionSet; history: Activity[] }
>;
export type DeductionSummary = Domain<Schema<"DeductionSummary">>;
export type DeductionInput = Input<Schema<"DeductionInput">>;
export type PreviewInput = Input<Schema<"PreviewInput">>;
export type PreviewLine = Domain<
    Schema<"PreviewLine">,
    Others<Schema<"PreviewLine">, "name">
>;
export type FinancePreview = Domain<
    Schema<"FinancePreview">,
    "gross" | "totalDeductions" | "net",
    { lines: PreviewLine[] }
>;

// --- Financial reports ---

export const REPORTS = ["revenue", "earnings", "collections"] as const;
export type ReportName = (typeof REPORTS)[number];

/** One month. What `first` and `second` are depends on the report. */
export type FinancePoint = Domain<
    Schema<"FinancePoint">,
    keyof Schema<"FinancePoint">
>;
export type RevenueRow = Domain<
    Schema<"RevenueRow">,
    Others<Schema<"RevenueRow">, "invoices" | "status">
>;
export type PaidStatus = RevenueRow["status"];
export type RevenueReport = Domain<
    Schema<"RevenueReport">,
    "invoiced" | "collected" | "outstanding",
    { chart: FinancePoint[]; rows: RevenueRow[] }
>;
export type EarningsReportRow = Domain<
    Schema<"EarningsRow">,
    Others<Schema<"EarningsRow">, "visits" | "billableMinutes">
>;
export type EarningsReport = Domain<
    Schema<"EarningsReport">,
    "gross" | "deductions" | "net",
    { chart: FinancePoint[]; rows: EarningsReportRow[] }
>;
export type ReasonCount = Domain<Schema<"ReasonCount">, "reason">;
export type CollectionReportRow = Domain<
    Schema<"CollectionRow">,
    Others<
        Schema<"CollectionRow">,
        "reference" | "attempts" | "successful" | "failed"
    >
>;
export type CollectionReport = Domain<
    Schema<"CollectionReport">,
    "successfulVolume" | "successRate",
    { failureReasons: ReasonCount[]; rows: CollectionReportRow[] }
>;
