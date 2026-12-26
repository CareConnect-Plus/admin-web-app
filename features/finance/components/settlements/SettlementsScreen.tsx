"use client";

import { WalletIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    ExportButton,
    MoneyOrDash,
    PersonCell,
    StatusBadge,
    formatDeduction,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { SETTLEMENT_STATUS } from "@/features/finance/components/settlements/settlementStatus";
import { downloadCsv, type CsvColumn } from "@/features/finance/lib/csv";
import {
    SETTLEMENTS_STUB,
    type Settlement,
} from "@/features/finance/stubs/settlements";
import { formatDate, formatDuration, toIsoDate } from "@/lib/format";

const TABS: FinanceTab<Settlement>[] = [
    { value: "all", label: "All" },
    { value: "settled", label: "Settled", match: s => s.status === "SETTLED" },
    { value: "pending", label: "Pending", match: s => s.status === "PENDING" },
    { value: "failed", label: "Failed", match: s => s.status === "FAILED" },
    {
        value: "disputed",
        label: "Disputed",
        match: s => s.status === "DISPUTED",
    },
];

function payableTime(s: Settlement) {
    const time = formatDuration(s.payableMinutes);
    return s.actualMinutes > s.limitMinutes ? `${time} · Capped` : time;
}

const columns: DataTableColumn<Settlement>[] = [
    {
        id: "carer",
        header: "Carer",
        cell: s => (
            <PersonCell
                name={s.carer.name}
                detail={s.carer.role}
                avatarUrl={s.carer.avatarUrl}
            />
        ),
        className: "min-w-52",
    },
    {
        id: "visitRef",
        header: "Visit Reference",
        cell: s => <span className="font-medium">{s.visitRef}</span>,
        secondary: s => formatDate(s.visitDate),
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "payable",
        header: "Payable Time",
        cell: payableTime,
        className: "whitespace-nowrap",
    },
    {
        id: "gross",
        header: "Gross Earnings",
        cell: s => <MoneyOrDash value={s.gross} label="Not calculated" />,
        className: "whitespace-nowrap",
    },
    {
        id: "deductions",
        header: "Deductions",
        cell: s =>
            s.deductions === null ? (
                "Not calculated"
            ) : (
                <ul className="flex flex-col">
                    {s.deductions.map(d => (
                        <li
                            key={d.name}
                            className="flex gap-2 whitespace-nowrap"
                        >
                            <span>{d.name}</span>
                            <span>{formatDeduction(d.amount)}</span>
                        </li>
                    ))}
                </ul>
            ),
        className: "min-w-48",
    },
    {
        id: "net",
        header: "Net Earnings",
        cell: s => <MoneyOrDash value={s.net} label="Not calculated" />,
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: s => <StatusBadge status={s.status} styles={SETTLEMENT_STATUS} />,
    },
];

const csvColumns: CsvColumn<Settlement>[] = [
    { header: "Visit reference", value: s => s.visitRef },
    { header: "Visit date", value: s => toIsoDate(s.visitDate) },
    { header: "Carer", value: s => s.carer.name },
    { header: "Role", value: s => s.carer.role },
    { header: "Payable minutes", value: s => s.payableMinutes },
    { header: "Gross (NGN)", value: s => s.gross?.toFixed(2) },
    {
        header: "Deductions (NGN)",
        value: s =>
            s.deductions?.reduce((sum, d) => sum + d.amount, 0).toFixed(2),
    },
    { header: "Net (NGN)", value: s => s.net?.toFixed(2) },
    { header: "Status", value: s => SETTLEMENT_STATUS[s.status].label },
];

const sum = (values: (number | null)[]) =>
    values.reduce<number>((total, value) => total + (value ?? 0), 0);

const plural = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`;

/**
 * Earnings Settlements Ledger (spec 0010): totals, then every settlement by
 * status. UI only: rows come from the settlements stub.
 */
export function SettlementsScreen() {
    const rows = SETTLEMENTS_STUB; // STUB: becomes the settlements query

    const calculated = rows.filter(s => s.gross !== null);
    const settled = rows.filter(s => s.status === "SETTLED");
    const disputed = rows.filter(s => s.status === "DISPUTED");
    const deductionTotal = sum(
        calculated.flatMap(s => s.deductions?.map(d => d.amount) ?? []),
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Earnings Settlements Ledger"
                description="Review carer earnings, reconcile wallet credits, and dispute settlements."
                actions={
                    <ExportButton
                        onExport={() =>
                            downloadCsv(
                                "earnings-settlements.csv",
                                csvColumns,
                                rows,
                            )
                        }
                    />
                }
            />

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Gross earnings"
                    format="money"
                    value={sum(calculated.map(s => s.gross))}
                    hint={
                        calculated.length > 0
                            ? "Calculated settlements"
                            : "No calculated settlements"
                    }
                />
                <MetricCard
                    label="Total deductions"
                    format="money"
                    value={deductionTotal}
                    hint={
                        calculated.length > 0
                            ? `Across ${plural(calculated.length, "calculated settlement", "calculated settlements")}`
                            : "Across calculated settlements"
                    }
                />
                <MetricCard
                    label="Net credited"
                    format="money"
                    value={sum(settled.map(s => s.net))}
                    hint={
                        settled.length > 0
                            ? `${plural(settled.length, "settlement", "settlements")} credited to wallets`
                            : "No settlements credited to wallets"
                    }
                />
                <MetricCard
                    label="Payouts on hold"
                    format="money"
                    value={sum(disputed.map(s => s.net))}
                    hint={
                        disputed.length > 0
                            ? plural(
                                  disputed.length,
                                  "disputed settlement",
                                  "disputed settlements",
                              )
                            : "No disputed settlements"
                    }
                />
            </MetricGroup>

            <FinanceTable
                label="Earnings settlements"
                prefix="settlements"
                tabs={TABS}
                columns={columns}
                rows={rows}
                getRowId={s => s.visitRef}
                getRowHref={s =>
                    `/finance/settlements/${encodeURIComponent(s.visitRef)}`
                }
                getRowLabel={s => `${s.visitRef}, ${s.carer.name}`}
                getDate={s => s.visitDate}
                dateLabel="Visit date"
                empty={{
                    icon: WalletIcon,
                    title: "No earnings settlement yet",
                    text: "No earnings settlements have been recorded yet. Completed visit earnings will appear here once they are automatically calculated and processed.",
                }}
            />
        </div>
    );
}
