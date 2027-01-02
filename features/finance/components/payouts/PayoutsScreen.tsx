"use client";

import { useQuery } from "@tanstack/react-query";
import { WalletIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import {
    NOT_RECORDED,
    RecordCard,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { financeQueries } from "@/features/finance/api/financeQueries";
import {
    ExportPageButton,
    RunBlock,
    money,
} from "@/features/finance/components/FinanceKit";
import {
    FREQUENCY,
    PAYOUT_STATUS,
} from "@/features/finance/components/financeStatus";
import { RunPayouts } from "@/features/finance/components/payouts/RunPayouts";
import { useRun } from "@/features/finance/hooks/useRun";
import { PAYOUT_LIST_SIZE } from "@/features/finance/rules";
import type { PayoutRow, PayoutStatus } from "@/features/finance/types";
import { styleOf, wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import type { CsvColumn } from "@/lib/csv";

const TABS: readonly ClinicalTab<PayoutStatus>[] = [
    { value: "all", label: "All" },
    { value: "pending", label: "Pending", status: "PENDING" },
    { value: "processed", label: "Processed", status: "PROCESSED" },
    { value: "failed", label: "Failed", status: "FAILED" },
];

const csvColumns: CsvColumn<PayoutRow>[] = [
    { header: "Payout", value: p => p.reference },
    { header: "Carer", value: p => p.carerName },
    { header: "Status", value: p => styleOf(PAYOUT_STATUS, p.status).label },
    { header: "Schedule", value: p => wordOf(FREQUENCY, p.frequency) },
    { header: "From", value: p => p.periodStart },
    { header: "To", value: p => p.periodEnd },
    { header: "Bank", value: p => p.bankName },
    { header: "Account", value: p => p.accountMasked },
    { header: "Amount (NGN)", value: p => p.amount?.toFixed(2) },
    { header: "Why it failed", value: p => p.failureReason },
];

/** "GTBank · ******8172", with whichever part is known. */
export const bankText = ({
    bankName,
    accountMasked,
}: {
    bankName: string | null;
    accountMasked: string | null;
}) => [bankName, accountMasked].filter(Boolean).join(" · ") || NOT_RECORDED;

/**
 * Payout Management (spec 0010): what is waiting, paid and on hold, then one
 * card per payout. A run makes the payouts; finance sends the money.
 */
export function PayoutsScreen() {
    return (
        <ListBoundary label="payouts">
            <Payouts />
        </ListBoundary>
    );
}

function Payouts() {
    const params = useTableParams({
        prefix: "payouts",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: {},
    });
    const search = useTableSearch(params);
    const summary = useQuery(financeQueries.payoutSummary());
    const list = useQuery(
        financeQueries.payouts(
            listParams(TABS, params, search.search, PAYOUT_LIST_SIZE),
        ),
    );
    const run = useRun("payouts");

    return (
        <>
            <PageHeader
                title="Payout Management"
                description="Run payouts, send the money at the bank, then record how each one ended."
                actions={
                    <Can permission="FINANCE.write">
                        <RunPayouts
                            run={run}
                            unpaid={summary.data?.walletBalance}
                        />
                    </Can>
                }
            />
            <RefreshNotice queries={[summary, list]} />
            <Can permission="FINANCE.write">
                <RunBlock
                    run={run}
                    title="The last payout run may have gone through"
                    tick="I checked the list and want to run it again"
                >
                    No answer came back. Look for new payouts in the list below
                    before you run it again.
                </RunBlock>
            </Can>
            <ClinicalFigures
                label="payout figures"
                query={summary}
                figures={[
                    {
                        label: "Total wallet balance",
                        format: "money",
                        value: s => s.walletBalance,
                        hint: "Not in a payout yet, all dates",
                    },
                    {
                        label: "Total deductions",
                        format: "money",
                        value: s => s.deductions,
                        hint: "Taken off carer earnings",
                    },
                    {
                        label: "Net credited",
                        format: "money",
                        value: s => s.paid,
                        hint: s => `${money(s.pending)} still pending`,
                    },
                    {
                        label: "Payouts on hold",
                        format: "money",
                        value: s => s.onHold,
                        hint: "View disputed visits",
                        href: "/finance/settlements?settlements_tab=disputed",
                    },
                ]}
            />
            <ClinicalList
                label="Payouts"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search payouts"
                tabs={TABS}
                pageSize={PAYOUT_LIST_SIZE}
                filters={
                    <ExportPageButton
                        filename="payouts.csv"
                        columns={csvColumns}
                        rows={list.data?.items ?? []}
                    />
                }
                getRowId={row => row.id}
                renderCard={row => <PayoutCard payout={row} />}
                empty={{
                    icon: WalletIcon,
                    title: "No payouts yet",
                    text: "No payouts have been created yet. They will appear here after you run payouts.",
                }}
            />
        </>
    );
}

/** One carer's payout card; the whole card opens the payout. */
function PayoutCard({ payout }: { payout: PayoutRow }) {
    const name = payout.carerName || NOT_RECORDED;
    return (
        <RecordCard
            href={`/finance/payouts/${encodeURIComponent(payout.id)}`}
            label={`${name}, ${payout.reference}`}
        >
            <span className="flex items-center justify-between gap-3">
                <StateBadge styles={PAYOUT_STATUS} value={payout.status} />
                <span className="text-foreground text-sm font-semibold">
                    {payout.reference}
                </span>
            </span>
            <span className="flex flex-col gap-2">
                <span className="text-foreground text-lg font-bold">
                    {name}
                </span>
                <span className="text-subtle-foreground text-sm">
                    {wordOf(FREQUENCY, payout.frequency) || NOT_RECORDED}
                </span>
            </span>
            <span className="mt-auto flex items-end justify-between gap-4 text-sm">
                <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-subtle-foreground">Bank account</span>
                    <span className="text-foreground truncate font-medium">
                        {bankText(payout)}
                    </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-subtle-foreground">Amount</span>
                    <span className="text-foreground font-medium tabular-nums">
                        {money(payout.amount)}
                    </span>
                </span>
            </span>
        </RecordCard>
    );
}
