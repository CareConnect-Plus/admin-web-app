import type {
    Calculation,
    CollectionReport,
    CollectionRun,
    DeductionDetail,
    DeductionInput,
    DeductionSet,
    DeductionStatus,
    DeductionSummary,
    EarningDetail,
    EarningRow,
    EarningStatus,
    EarningsReport,
    EarningsSummary,
    EligibleList,
    FinancePreview,
    InvoiceDetail,
    InvoiceInput,
    InvoiceRow,
    InvoiceStatus,
    InvoiceSummary,
    MandateDetail,
    MandateInput,
    MandateRow,
    MandateStatus,
    MandateSummary,
    OutcomeInput,
    PayBand,
    PayBandDetail,
    PayBandInput,
    PayBandStatus,
    PayBandSummary,
    PayoutDetail,
    PayoutRow,
    PayoutStatus,
    PayoutStatusInput,
    PayoutSummary,
    PreviewInput,
    RecalculateInput,
    ReportName,
    ResolveInput,
    RevenueReport,
    RunResult,
} from "@/features/finance/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The tenant finance calls (spec 0010). The API never moves money: a run or a
 * result only records what finance does at the bank.
 */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/finance", ...parts.map(encodeURIComponent)].join(
        "/",
    );

type Filters<Status extends string> = { status?: Status; search?: string };
/** `page` counts from 0. */
type Paging = { page: number; size: number };
/** Calendar days, both included. */
export type DayRange = { from?: string; to?: string };

export type SettlementFilters = Filters<EarningStatus> & DayRange;
export type SettlementListParams = SettlementFilters & Paging;
export type PayoutListParams = Filters<PayoutStatus> & Paging;
export type MandateListParams = Filters<MandateStatus> & Paging;
export type InvoiceListParams = Filters<InvoiceStatus> & DayRange & Paging;
export type PayBandListParams = Filters<PayBandStatus> & Paging;
export type DeductionListParams = Filters<DeductionStatus> & Paging;
export type ReportParams = { from: string; to: string; patientId?: string };

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function post<T>(url: string, body: object = {}, signal?: AbortSignal) {
    const { data } = await apiClient.post<T>(url, body, { signal });
    return data;
}
async function put<T>(url: string, body: object) {
    const { data } = await apiClient.put<T>(url, body);
    return data;
}
async function getCsv(url: string, params: object): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(url, {
        params,
        responseType: "blob",
        headers: { Accept: "text/csv, */*" },
    });
    return data;
}

export const financeApi = {
    settlements: (params: SettlementListParams, signal?: AbortSignal) =>
        get<Page<EarningRow>>(path("settlements"), signal, params),
    /** This month so far, unless a range is given. */
    settlementSummary: (range: DayRange, signal?: AbortSignal) =>
        get<EarningsSummary>(path("settlements", "summary"), signal, range),
    exportSettlements: (filters: SettlementFilters) =>
        getCsv(path("settlements", "export"), filters),
    settlement: (visitId: string, signal?: AbortSignal) =>
        get<EarningDetail>(path("settlements", visitId), signal),
    /** What the visit would pay with this band. Saves nothing. */
    previewSettlement: (
        visitId: string,
        payBandId: string,
        signal?: AbortSignal,
    ) =>
        get<Calculation>(path("settlements", visitId, "preview"), signal, {
            payBandId,
        }),
    /** Also gives the carer this pay band. */
    recalculate: (visitId: string, input: RecalculateInput) =>
        post<EarningDetail>(path("settlements", visitId, "recalculate"), input),
    /** 409 `NOT_PENDING` or `ALREADY_IN_PAYOUT`. */
    dispute: (visitId: string, reason: string) =>
        post<EarningDetail>(path("settlements", visitId, "dispute"), {
            reason,
        }),
    /** The note goes to the carer. */
    resolve: (visitId: string, input: ResolveInput) =>
        post<EarningDetail>(path("settlements", visitId, "resolve"), input),

    payouts: (params: PayoutListParams, signal?: AbortSignal) =>
        get<Page<PayoutRow>>(path("payouts"), signal, params),
    payoutSummary: (signal?: AbortSignal) =>
        get<PayoutSummary>(path("payouts", "summary"), signal),
    payout: (id: string, signal?: AbortSignal) =>
        get<PayoutDetail>(path("payouts", id), signal),
    /** One pending payout for each carer with a bank account. */
    runPayouts: (periodEnd: string) =>
        post<RunResult>(path("payouts", "run"), { periodEnd }),
    /** The carer is told. FAILED returns the visits to the next run. */
    recordPayout: (id: string, input: PayoutStatusInput) =>
        post<PayoutDetail>(path("payouts", id, "status"), input),

    mandates: (params: MandateListParams, signal?: AbortSignal) =>
        get<Page<MandateRow>>(path("mandates"), signal, params),
    mandateSummary: (signal?: AbortSignal) =>
        get<MandateSummary>(path("mandates", "summary"), signal),
    eligibleMandates: (signal?: AbortSignal) =>
        get<EligibleList>(path("mandates", "eligible"), signal),
    mandate: (id: string, signal?: AbortSignal) =>
        get<MandateDetail>(path("mandates", id), signal),
    /** 409 `MANDATE_EXISTS` when the patient has one. */
    registerMandate: (input: MandateInput) =>
        post<MandateDetail>(path("mandates"), input),
    activateMandate: (id: string) =>
        post<MandateDetail>(path("mandates", id, "activate")),
    cancelMandate: (id: string, reason: string) =>
        post<MandateDetail>(path("mandates", id, "cancel"), { reason }),
    /** One pending collection for each mandate that is due. 409 `NOTHING_DUE`. */
    runCollection: () => post<CollectionRun>(path("mandates", "run")),
    recordCollection: (id: string, input: OutcomeInput) =>
        post<MandateDetail>(path("collections", id, "result"), input),
    retryCollection: (id: string) =>
        post<MandateDetail>(path("collections", id, "retry")),
    /** Sends the patient an invoice for the amount, right away. */
    async convertCollection(id: string, dueDate: string) {
        const { data } = await apiClient.post<MandateDetail>(
            path("collections", id, "invoice"),
            {},
            { params: { dueDate } },
        );
        return data;
    },

    invoices: (params: InvoiceListParams, signal?: AbortSignal) =>
        get<Page<InvoiceRow>>(path("invoices"), signal, params),
    invoiceSummary: (signal?: AbortSignal) =>
        get<InvoiceSummary>(path("invoices", "summary"), signal),
    invoice: (id: string, signal?: AbortSignal) =>
        get<InvoiceDetail>(path("invoices", id), signal),
    /** `send` false saves a draft, true sends it. 409 `NO_FAMILY_MEMBER`. */
    createInvoice: (input: InvoiceInput) =>
        post<InvoiceDetail>(path("invoices"), input),
    /** Drafts only: 409 `NOT_A_DRAFT`. */
    updateInvoice: (id: string, input: InvoiceInput) =>
        put<InvoiceDetail>(path("invoices", id), input),
    async deleteInvoice(id: string) {
        await apiClient.delete(path("invoices", id));
    },
    sendInvoice: (id: string) =>
        post<InvoiceDetail>(path("invoices", id, "send")),

    payBands: (params: PayBandListParams, signal?: AbortSignal) =>
        get<Page<PayBand>>(path("pay-bands"), signal, params),
    payBandSummary: (signal?: AbortSignal) =>
        get<PayBandSummary>(path("pay-bands", "summary"), signal),
    payBand: (id: string, signal?: AbortSignal) =>
        get<PayBandDetail>(path("pay-bands", id), signal),
    /** 409 `NAME_IN_USE`. */
    createPayBand: (input: PayBandInput) =>
        post<PayBandDetail>(path("pay-bands"), input),
    updatePayBand: (id: string, input: PayBandInput) =>
        put<PayBandDetail>(path("pay-bands", id), input),
    archivePayBand: (id: string) =>
        post<PayBandDetail>(path("pay-bands", id, "archive")),

    deductions: (params: DeductionListParams, signal?: AbortSignal) =>
        get<Page<DeductionSet>>(path("deductions"), signal, params),
    deductionSummary: (signal?: AbortSignal) =>
        get<DeductionSummary>(path("deductions", "summary"), signal),
    deduction: (id: string, signal?: AbortSignal) =>
        get<DeductionDetail>(path("deductions", id), signal),
    /** At most 100% in total: `PERCENT_TOO_HIGH`. */
    createDeduction: (input: DeductionInput) =>
        post<DeductionDetail>(path("deductions"), input),
    updateDeduction: (id: string, input: DeductionInput) =>
        put<DeductionDetail>(path("deductions", id), input),
    archiveDeduction: (id: string) =>
        post<DeductionDetail>(path("deductions", id, "archive")),
    /** A POST, so it needs Write (ASSUMED:). Saves nothing. */
    previewDeductions: (input: PreviewInput, signal?: AbortSignal) =>
        post<FinancePreview>(path("deductions", "preview"), input, signal),

    revenueReport: (params: ReportParams, signal?: AbortSignal) =>
        get<RevenueReport>(path("reports", "revenue"), signal, params),
    earningsReport: (params: ReportParams, signal?: AbortSignal) =>
        get<EarningsReport>(path("reports", "earnings"), signal, params),
    collectionReport: (params: ReportParams, signal?: AbortSignal) =>
        get<CollectionReport>(path("reports", "collections"), signal, params),
    exportReport: (report: ReportName, params: ReportParams) =>
        getCsv(path("reports", report, "export"), params),
};
