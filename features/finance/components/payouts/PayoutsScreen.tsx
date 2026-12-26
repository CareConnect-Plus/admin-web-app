"use client";

import Link from "next/link";
import { WalletIcon } from "lucide-react";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    ExportButton,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { PAYOUT_STATUS } from "@/features/finance/components/payouts/payoutStatus";
import { downloadCsv } from "@/features/finance/lib/csv";
import { PAYOUTS_STUB, type Payout } from "@/features/finance/stubs/payouts";
import { formatMoney } from "@/lib/format";

const TABS: FinanceTab<Payout>[] = [
    { value: "all", label: "All" },
    {
        value: "processed",
        label: "Processed",
        match: p => p.status === "PROCESSED",
    },
    { value: "pending", label: "Pending", match: p => p.status === "PENDING" },
    { value: "failed", label: "Failed", match: p => p.status === "FAILED" },
    {
        value: "disputed",
        label: "Disputed",
        match: p => p.status === "DISPUTED",
    },
];

const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

const bankLabel = (p: Payout) =>
    p.bank ? `${p.bank.name} · ••••${p.bank.last4}` : "No account on file";

const href = (p: Payout) => `/finance/payouts/${encodeURIComponent(p.ref)}`;

/**
 * Payout Management (spec 0010): wallet totals, then one card per carer
 * with their schedule, bank account and wallet balance. UI only.
 */
export function PayoutsScreen() {
    const rows = PAYOUTS_STUB; // STUB: becomes the payouts query

    const sum = (list: Payout[], pick: (p: Payout) => number) =>
        list.reduce((total, p) => total + pick(p), 0);
    const credited = rows.filter(p => p.status === "PROCESSED");
    const held = rows.filter(p => p.status === "DISPUTED");

    const exportCsv = () =>
        downloadCsv(
            "payouts.csv",
            [
                { header: "Payout", value: p => p.ref },
                { header: "Carer", value: p => p.carer.name },
                { header: "Status", value: p => PAYOUT_STATUS[p.status].label },
                { header: "Schedule", value: p => p.schedule },
                { header: "Bank account", value: bankLabel },
                {
                    header: "Wallet balance",
                    value: p => p.walletBalance.toFixed(2),
                },
                { header: "Payout amount", value: p => p.amount.toFixed(2) },
            ],
            rows,
        );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Payout Management"
                description="Review funded wallets, bank account readiness, and payout schedules."
                actions={<ExportButton onExport={exportCsv} />}
            />

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Total wallet balance"
                    format="money"
                    value={sum(rows, p => p.walletBalance)}
                    hint="Calculated settlements"
                />
                <MetricCard
                    label="Total deductions"
                    format="money"
                    value={sum(rows, p => p.deductions)}
                    hint={`Across ${plural(rows.length, "calculated settlement", "calculated settlements")}`}
                />
                <MetricCard
                    label="Net credited"
                    format="money"
                    value={sum(credited, p => p.amount)}
                    hint={`${plural(credited.length, "settlement", "settlements")} credited to wallets`}
                />
                <MetricCard
                    label="Payouts on hold"
                    format="money"
                    value={sum(held, p => p.amount)}
                    hint={plural(
                        held.length,
                        "disputed settlement",
                        "disputed settlements",
                    )}
                />
            </MetricGroup>

            <FinanceTable
                label="Payouts"
                prefix="payouts"
                tabs={TABS}
                rows={rows}
                getRowId={p => p.ref}
                getRowHref={href}
                getDate={p => p.initiatedAt}
                dateLabel="Payout initiated"
                pageSize={9}
                renderCard={p => <PayoutCard payout={p} />}
                empty={{
                    icon: WalletIcon,
                    title: "No payouts yet",
                    text: "No payouts have been processed yet. Payout records will appear here once transfers are initiated.",
                }}
            />
        </div>
    );
}

/** One carer's payout card; the whole card opens the payout. */
function PayoutCard({ payout: p }: { payout: Payout }) {
    return (
        <Link
            href={href(p)}
            className="border-border bg-card hover:border-input-hover focus-ring flex w-full flex-col gap-4 rounded-xl border p-4 transition-colors"
        >
            <span>
                <StatusBadge
                    status={p.status}
                    styles={PAYOUT_STATUS}
                    dot={false}
                />
            </span>
            <span className="flex flex-col gap-2">
                <span className="text-foreground text-lg font-bold">
                    {p.carer.name}
                </span>
                <span className="text-subtle-foreground text-sm">
                    {p.schedule}
                </span>
            </span>
            <span className="flex items-end justify-between gap-4 text-sm">
                <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-subtle-foreground">Bank account</span>
                    <span className="text-foreground truncate font-medium">
                        {bankLabel(p)}
                    </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-subtle-foreground">
                        Wallet balance
                    </span>
                    <span className="text-foreground font-medium tabular-nums">
                        {formatMoney(p.walletBalance)}
                    </span>
                </span>
            </span>
        </Link>
    );
}
