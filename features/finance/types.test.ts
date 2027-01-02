import { describe, expect, expectTypeOf, it } from "vitest";

import type {
    Activity,
    Calculation,
    Collection,
    CollectionReport,
    CollectionReportRow,
    CollectionRun,
    Deduction,
    DeductionDetail,
    DeductionSet,
    DeductionSummary,
    Dispute,
    EarningDetail,
    EarningRow,
    EarningsReport,
    EarningsReportRow,
    EarningsSummary,
    Eligible,
    EligibleList,
    Entry,
    FinancePoint,
    FinancePreview,
    InvoiceDetail,
    InvoiceItem,
    InvoiceRow,
    InvoiceSummary,
    MandateDetail,
    MandateRow,
    MandateSummary,
    PayBand,
    PayBandDetail,
    PayBandSummary,
    PayoutDetail,
    PayoutRow,
    PayoutSummary,
    PreviewLine,
    ReasonCount,
    RevenueReport,
    RevenueRow,
    RunResult,
    Skipped,
    StaffRate,
    StaffTypeRef,
} from "@/features/finance/types";
import type { components } from "@/lib/api/openapi";
import type { Schema } from "@/lib/api/types";

// covers: spec 0005 AC-6 (wire keys) for Finance

type SameKeys<T, Name extends keyof components["schemas"]> = [
    keyof T,
    keyof Schema<Name>,
] extends [keyof Schema<Name>, keyof T]
    ? true
    : false;

describe("finance domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<
            [
                SameKeys<Activity, "Activity">,
                SameKeys<Deduction, "Deduction">,
                SameKeys<EarningRow, "EarningRow">,
                SameKeys<Dispute, "Dispute">,
                SameKeys<EarningDetail, "EarningDetail">,
                SameKeys<EarningsSummary, "EarningsSummary">,
                SameKeys<Calculation, "Calculation">,
                SameKeys<PayoutRow, "PayoutRow">,
                SameKeys<PayoutDetail, "PayoutDetail">,
                SameKeys<PayoutSummary, "PayoutSummary">,
                SameKeys<Skipped, "Skipped">,
                SameKeys<RunResult, "RunResult">,
                SameKeys<MandateRow, "MandateRow">,
                SameKeys<Collection, "Collection">,
                SameKeys<MandateDetail, "MandateDetail">,
                SameKeys<MandateSummary, "MandateSummary">,
                SameKeys<Eligible, "Eligible">,
                SameKeys<EligibleList, "EligibleList">,
                SameKeys<CollectionRun, "CollectionRun">,
                SameKeys<InvoiceRow, "InvoiceRow">,
                SameKeys<InvoiceItem, "InvoiceItem">,
                SameKeys<InvoiceDetail, "InvoiceDetail">,
                SameKeys<InvoiceSummary, "InvoiceSummary">,
                SameKeys<StaffTypeRef, "StaffTypeRef">,
                SameKeys<PayBand, "PayBand">,
                SameKeys<StaffRate, "StaffRate">,
                SameKeys<PayBandDetail, "PayBandDetail">,
                SameKeys<PayBandSummary, "PayBandSummary">,
                SameKeys<Entry, "Entry">,
                SameKeys<DeductionSet, "DeductionSet">,
                SameKeys<DeductionDetail, "DeductionDetail">,
                SameKeys<DeductionSummary, "DeductionSummary">,
                SameKeys<PreviewLine, "PreviewLine">,
                SameKeys<FinancePreview, "FinancePreview">,
                SameKeys<FinancePoint, "FinancePoint">,
                SameKeys<RevenueRow, "RevenueRow">,
                SameKeys<RevenueReport, "RevenueReport">,
                SameKeys<EarningsReportRow, "EarningsRow">,
                SameKeys<EarningsReport, "EarningsReport">,
                SameKeys<ReasonCount, "ReasonCount">,
                SameKeys<CollectionReportRow, "CollectionRow">,
                SameKeys<CollectionReport, "CollectionReport">,
            ][number]
        >().toEqualTypeOf<true>();
        expect(true).toBe(true);
    });
});
