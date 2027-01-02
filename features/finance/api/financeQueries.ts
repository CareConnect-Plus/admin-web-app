import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    financeApi,
    type DayRange,
    type DeductionListParams,
    type InvoiceListParams,
    type MandateListParams,
    type PayBandListParams,
    type PayoutListParams,
    type ReportParams,
    type SettlementFilters,
    type SettlementListParams,
} from "@/features/finance/api/financeApi";
import type {
    DeductionInput,
    Entry,
    InvoiceInput,
    MandateInput,
    OutcomeInput,
    PayBandInput,
    PayoutStatusInput,
    RecalculateInput,
    ReportName,
    ResolveInput,
} from "@/features/finance/types";
import { pickersKeys } from "@/features/pickers/api/pickersQueries";

export type Section =
    | "settlements"
    | "payouts"
    | "mandates"
    | "invoices"
    | "payBands"
    | "deductions";

/** Query keys for Finance, rooted at `["finance"]`. */
export const financeKeys = {
    all: ["finance"] as const,
    section: (section: Section) => [...financeKeys.all, section] as const,
    /** A section's lists and figures, asked for again after every save. */
    overview: (section: Section) =>
        [...financeKeys.section(section), "overview"] as const,
    summary: (section: Section, range: DayRange = {}) =>
        [...financeKeys.overview(section), "summary", range] as const,
    list: (section: Section, params: object) =>
        [...financeKeys.overview(section), "list", params] as const,
    record: (section: Section, id: string) =>
        [...financeKeys.section(section), "record", id] as const,
    report: (report: ReportName, params: ReportParams) =>
        [...financeKeys.all, "reports", report, params] as const,
};

/** Never fresh: opening a page always asks again. There is no timer. */
const LIVE = { staleTime: 0 } as const;
/** Every list keeps the previous page on screen while the next one loads. */
const LIST = { ...LIVE, placeholderData: keepPreviousData } as const;

export const financeQueries = {
    settlementSummary: (range: DayRange) =>
        queryOptions({
            queryKey: financeKeys.summary("settlements", range),
            queryFn: ({ signal }) =>
                financeApi.settlementSummary(range, signal),
            ...LIVE,
        }),
    settlements: (params: SettlementListParams) =>
        queryOptions({
            queryKey: financeKeys.list("settlements", params),
            queryFn: ({ signal }) => financeApi.settlements(params, signal),
            ...LIST,
        }),
    settlement: (visitId: string) =>
        queryOptions({
            queryKey: financeKeys.record("settlements", visitId),
            queryFn: ({ signal }) => financeApi.settlement(visitId, signal),
            ...LIVE,
        }),
    settlementPreview: (visitId: string, payBandId: string) =>
        queryOptions({
            queryKey: [
                ...financeKeys.section("settlements"),
                "preview",
                visitId,
                payBandId,
            ] as const,
            queryFn: ({ signal }) =>
                financeApi.previewSettlement(visitId, payBandId, signal),
            ...LIVE,
        }),

    payoutSummary: () =>
        queryOptions({
            queryKey: financeKeys.summary("payouts"),
            queryFn: ({ signal }) => financeApi.payoutSummary(signal),
            ...LIVE,
        }),
    payouts: (params: PayoutListParams) =>
        queryOptions({
            queryKey: financeKeys.list("payouts", params),
            queryFn: ({ signal }) => financeApi.payouts(params, signal),
            ...LIST,
        }),
    payout: (id: string) =>
        queryOptions({
            queryKey: financeKeys.record("payouts", id),
            queryFn: ({ signal }) => financeApi.payout(id, signal),
            ...LIVE,
        }),

    mandateSummary: () =>
        queryOptions({
            queryKey: financeKeys.summary("mandates"),
            queryFn: ({ signal }) => financeApi.mandateSummary(signal),
            ...LIVE,
        }),
    mandates: (params: MandateListParams) =>
        queryOptions({
            queryKey: financeKeys.list("mandates", params),
            queryFn: ({ signal }) => financeApi.mandates(params, signal),
            ...LIST,
        }),
    /**
     * What the Run Collection window asks the admin to confirm. It never
     * changes behind their back, and a closed window forgets it.
     */
    eligibleMandates: () =>
        queryOptions({
            queryKey: [...financeKeys.section("mandates"), "eligible"] as const,
            queryFn: ({ signal }) => financeApi.eligibleMandates(signal),
            ...LIVE,
            gcTime: 0,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
        }),
    mandate: (id: string) =>
        queryOptions({
            queryKey: financeKeys.record("mandates", id),
            queryFn: ({ signal }) => financeApi.mandate(id, signal),
            ...LIVE,
        }),

    invoiceSummary: () =>
        queryOptions({
            queryKey: financeKeys.summary("invoices"),
            queryFn: ({ signal }) => financeApi.invoiceSummary(signal),
            ...LIVE,
        }),
    invoices: (params: InvoiceListParams) =>
        queryOptions({
            queryKey: financeKeys.list("invoices", params),
            queryFn: ({ signal }) => financeApi.invoices(params, signal),
            ...LIST,
        }),
    invoice: (id: string) =>
        queryOptions({
            queryKey: financeKeys.record("invoices", id),
            queryFn: ({ signal }) => financeApi.invoice(id, signal),
            ...LIVE,
        }),

    payBandSummary: () =>
        queryOptions({
            queryKey: financeKeys.summary("payBands"),
            queryFn: ({ signal }) => financeApi.payBandSummary(signal),
            ...LIVE,
        }),
    payBands: (params: PayBandListParams) =>
        queryOptions({
            queryKey: financeKeys.list("payBands", params),
            queryFn: ({ signal }) => financeApi.payBands(params, signal),
            ...LIST,
        }),
    payBand: (id: string) =>
        queryOptions({
            queryKey: financeKeys.record("payBands", id),
            queryFn: ({ signal }) => financeApi.payBand(id, signal),
            ...LIVE,
        }),

    deductionSummary: () =>
        queryOptions({
            queryKey: financeKeys.summary("deductions"),
            queryFn: ({ signal }) => financeApi.deductionSummary(signal),
            ...LIVE,
        }),
    deductions: (params: DeductionListParams) =>
        queryOptions({
            queryKey: financeKeys.list("deductions", params),
            queryFn: ({ signal }) => financeApi.deductions(params, signal),
            ...LIST,
        }),
    deduction: (id: string) =>
        queryOptions({
            queryKey: financeKeys.record("deductions", id),
            queryFn: ({ signal }) => financeApi.deduction(id, signal),
            ...LIVE,
        }),
    /** The same sums give the same answer, so this one may stay fresh. */
    deductionPreview: (gross: number, entries: Entry[]) =>
        queryOptions({
            queryKey: [
                ...financeKeys.all,
                "deductionPreview",
                gross,
                entries,
            ] as const,
            queryFn: ({ signal }) =>
                financeApi.previewDeductions(
                    {
                        gross,
                        entries: entries.map(({ name, percent }) => ({
                            name: name ?? undefined,
                            percent: percent ?? undefined,
                        })),
                    },
                    signal,
                ),
            placeholderData: keepPreviousData,
        }),

    revenueReport: (params: ReportParams) =>
        queryOptions({
            queryKey: financeKeys.report("revenue", params),
            queryFn: ({ signal }) => financeApi.revenueReport(params, signal),
            ...LIVE,
        }),
    earningsReport: (params: ReportParams) =>
        queryOptions({
            queryKey: financeKeys.report("earnings", params),
            queryFn: ({ signal }) => financeApi.earningsReport(params, signal),
            ...LIVE,
        }),
    collectionReport: (params: ReportParams) =>
        queryOptions({
            queryKey: financeKeys.report("collections", params),
            queryFn: ({ signal }) =>
                financeApi.collectionReport(params, signal),
            ...LIVE,
        }),
};

/** What else a save in a section changes: whole sections, and dropdowns. */
const ALSO: Record<Section, readonly (readonly unknown[])[]> = {
    settlements: [
        financeKeys.section("payouts"),
        // Recalculating gives the carer a pay band.
        pickersKeys.options("pay-bands"),
    ],
    payouts: [financeKeys.section("settlements")],
    // A collection can become an invoice.
    mandates: [financeKeys.section("invoices")],
    invoices: [],
    payBands: [pickersKeys.options("pay-bands")],
    deductions: [],
};

/** Asks again for everything a save in this section may have changed. */
export function askAgain(queryClient: QueryClient, section: Section) {
    for (const queryKey of [financeKeys.section(section), ...ALSO[section]])
        void queryClient.invalidateQueries({ queryKey });
}

/**
 * Shows `record` at once, whether we saved it or just read it, and asks for
 * the lists and figures again. A read already on its way is dropped: its
 * answer may be older.
 */
export async function showRecord<Data>(
    queryClient: QueryClient,
    section: Section,
    id: string,
    record: Data,
) {
    const queryKey = financeKeys.record(section, id);
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, record);
    for (const stale of [financeKeys.overview(section), ...ALSO[section]])
        void queryClient.invalidateQueries({ queryKey: stale });
}

/** Forgets a deleted draft, and asks for the list and figures again. */
export function dropInvoice(queryClient: QueryClient, id: string) {
    queryClient.removeQueries({ queryKey: financeKeys.record("invoices", id) });
    void queryClient.invalidateQueries({
        queryKey: financeKeys.overview("invoices"),
    });
}

/*
 * The screens say what went wrong themselves, so no mutation toasts. Each one
 * is sent at once or fails, and never again on its own (AC-6).
 */
const SEND_ONCE = { meta: { toast: false }, networkMode: "always" } as const;

/** One save on the record with this id, whose answer is that record. */
const change = <Data, Variables = void>(
    queryClient: QueryClient,
    section: Section,
    id: string,
    send: (variables: Variables) => Promise<Data>,
) =>
    mutationOptions({
        mutationFn: send,
        ...SEND_ONCE,
        onSuccess: saved => showRecord(queryClient, section, id, saved),
    });
/** One save that makes a new record, or a whole run of them. */
const add = <Data, Variables = void>(
    queryClient: QueryClient,
    section: Section,
    send: (variables: Variables) => Promise<Data>,
) =>
    mutationOptions({
        mutationFn: send,
        ...SEND_ONCE,
        onSuccess: () => askAgain(queryClient, section),
    });

export const financeMutations = {
    exportSettlements: () =>
        mutationOptions({
            mutationFn: (filters: SettlementFilters) =>
                financeApi.exportSettlements(filters),
        }),
    dispute: (queryClient: QueryClient, id: string) =>
        change(queryClient, "settlements", id, (reason: string) =>
            financeApi.dispute(id, reason),
        ),
    resolve: (queryClient: QueryClient, id: string) =>
        change(queryClient, "settlements", id, (input: ResolveInput) =>
            financeApi.resolve(id, input),
        ),
    recalculate: (queryClient: QueryClient, id: string) =>
        change(queryClient, "settlements", id, (input: RecalculateInput) =>
            financeApi.recalculate(id, input),
        ),

    runPayouts: (queryClient: QueryClient) =>
        add(queryClient, "payouts", (periodEnd: string) =>
            financeApi.runPayouts(periodEnd),
        ),
    recordPayout: (queryClient: QueryClient, id: string) =>
        change(queryClient, "payouts", id, (input: PayoutStatusInput) =>
            financeApi.recordPayout(id, input),
        ),

    /** Holds the full account number, so nothing keeps it once sent. */
    registerMandate: (queryClient: QueryClient) => ({
        ...add(queryClient, "mandates", (input: MandateInput) =>
            financeApi.registerMandate(input),
        ),
        gcTime: 0,
    }),
    activateMandate: (queryClient: QueryClient, id: string) =>
        change(queryClient, "mandates", id, () =>
            financeApi.activateMandate(id),
        ),
    cancelMandate: (queryClient: QueryClient, id: string) =>
        change(queryClient, "mandates", id, (reason: string) =>
            financeApi.cancelMandate(id, reason),
        ),
    runCollection: (queryClient: QueryClient) =>
        add(queryClient, "mandates", () => financeApi.runCollection()),
    /** These three answer with the whole mandate. */
    recordCollection: (
        queryClient: QueryClient,
        mandateId: string,
        collectionId: string,
    ) =>
        change(queryClient, "mandates", mandateId, (input: OutcomeInput) =>
            financeApi.recordCollection(collectionId, input),
        ),
    retryCollection: (
        queryClient: QueryClient,
        mandateId: string,
        collectionId: string,
    ) =>
        change(queryClient, "mandates", mandateId, () =>
            financeApi.retryCollection(collectionId),
        ),
    convertCollection: (
        queryClient: QueryClient,
        mandateId: string,
        collectionId: string,
    ) =>
        change(queryClient, "mandates", mandateId, (dueDate: string) =>
            financeApi.convertCollection(collectionId, dueDate),
        ),

    createInvoice: (queryClient: QueryClient) =>
        add(queryClient, "invoices", (input: InvoiceInput) =>
            financeApi.createInvoice(input),
        ),
    updateInvoice: (queryClient: QueryClient, id: string) =>
        change(queryClient, "invoices", id, (input: InvoiceInput) =>
            financeApi.updateInvoice(id, input),
        ),
    sendInvoice: (queryClient: QueryClient, id: string) =>
        change(queryClient, "invoices", id, () => financeApi.sendInvoice(id)),
    /** The caller drops the record once it has left the page. */
    deleteInvoice: (id: string) =>
        mutationOptions({
            mutationFn: () => financeApi.deleteInvoice(id),
            ...SEND_ONCE,
        }),

    createPayBand: (queryClient: QueryClient) =>
        add(queryClient, "payBands", (input: PayBandInput) =>
            financeApi.createPayBand(input),
        ),
    updatePayBand: (queryClient: QueryClient, id: string) =>
        change(queryClient, "payBands", id, (input: PayBandInput) =>
            financeApi.updatePayBand(id, input),
        ),
    archivePayBand: (queryClient: QueryClient, id: string) =>
        change(queryClient, "payBands", id, () =>
            financeApi.archivePayBand(id),
        ),

    createDeduction: (queryClient: QueryClient) =>
        add(queryClient, "deductions", (input: DeductionInput) =>
            financeApi.createDeduction(input),
        ),
    updateDeduction: (queryClient: QueryClient, id: string) =>
        change(queryClient, "deductions", id, (input: DeductionInput) =>
            financeApi.updateDeduction(id, input),
        ),
    archiveDeduction: (queryClient: QueryClient, id: string) =>
        change(queryClient, "deductions", id, () =>
            financeApi.archiveDeduction(id),
        ),

    exportReport: () =>
        mutationOptions({
            mutationFn: ({
                report,
                params,
            }: {
                report: ReportName;
                params: ReportParams;
            }) => financeApi.exportReport(report, params),
        }),
};
