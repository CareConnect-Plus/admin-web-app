"use client";

import { ArrowUpIcon } from "lucide-react";

import { MetricCard, MetricGroup } from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import {
    formatDeduction,
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    CollectionOutcomeCard,
    FailureReasonsCard,
} from "@/features/finance/components/reports/CollectionCards";
import {
    EarningsChart,
    RevenueChart,
} from "@/features/finance/components/reports/ReportCharts";
import {
    ReportTable,
    type ReportColumn,
} from "@/features/finance/components/reports/ReportTable";
import {
    PAYOUT_STATE,
    REVENUE_STATUS,
    successRateTone,
} from "@/features/finance/components/reports/reportStatus";
import { downloadCsv } from "@/features/finance/lib/csv";
import {
    FAILURE_REASON_LABEL,
    type CollectionReport,
    type CollectionRow,
    type EarningsReport,
    type EarningsRow,
    type ReportPeriod,
    type RevenueReport,
    type RevenueRow,
} from "@/features/finance/stubs/reports";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";

const plural = (n: number, one: string, many: string) =>
    `${formatNumber(n)} ${n === 1 ? one : many}`;

const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

const hours = (value: number) => `${value.toFixed(1)} hrs`;

/* Revenue summary */

const pending = (row: RevenueRow) => row.invoiced - row.collected;

const REVENUE_COLUMNS: ReportColumn<RevenueRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: row => row.patient.name,
        secondary: row => row.patient.code,
        className: "min-w-44",
    },
    { id: "invoices", header: "Invoices", cell: row => row.invoices },
    {
        id: "invoiced",
        header: "Invoiced (NGN)",
        cell: row => formatMoney(row.invoiced),
    },
    {
        id: "collected",
        header: "Collected (NGN)",
        cell: row => formatMoney(row.collected),
    },
    {
        id: "pending",
        header: "Pending",
        cell: row => formatMoney(pending(row)),
    },
    {
        id: "realization",
        header: "Realization",
        cell: row => formatPercent(ratio(row.collected, row.invoiced), 1),
    },
    {
        id: "status",
        header: "Collection Status",
        cell: row => (
            <StatusBadge status={row.status} styles={REVENUE_STATUS} />
        ),
        className: "whitespace-nowrap",
    },
];

export function RevenueView({
    report,
    period,
}: {
    report: RevenueReport;
    period: ReportPeriod;
}) {
    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total invoiced (NGN)"
                    format="money"
                    value={report.invoiced}
                    hint={`Across ${plural(report.invoices, "generated invoice", "generated invoices")}`}
                />
                <MetricCard
                    label="Total collected (NGN)"
                    format="money"
                    value={report.collected}
                    hint="Settled via direct debit & manual transfer"
                />
                <MetricCard
                    label="Outstanding balance (NGN)"
                    format="money"
                    value={report.invoiced - report.collected}
                    hint="Pending retries & manual invoices"
                />
            </MetricGroup>
            {report.rows.length > 0 && (
                <>
                    <RevenueChart points={report.series} period={period} />
                    <ReportTable
                        title="Revenue Breakdown by Patient Account"
                        description={
                            <span className="flex items-center gap-1.5">
                                <span className="text-success flex items-center gap-1 font-medium">
                                    <ArrowUpIcon
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                    {formatPercent(
                                        ratio(
                                            report.collected,
                                            report.invoiced,
                                        ),
                                        1,
                                    )}
                                </span>
                                Collection Realization Rate
                            </span>
                        }
                        columns={REVENUE_COLUMNS}
                        rows={report.rows}
                        getRowId={row => row.patient.id}
                    />
                </>
            )}
        </>
    );
}

export const exportRevenue = (report: RevenueReport) =>
    downloadCsv(
        "revenue-summary.csv",
        [
            { header: "Patient", value: r => r.patient.name },
            { header: "Patient code", value: r => r.patient.code },
            { header: "Invoices", value: r => r.invoices },
            { header: "Invoiced (NGN)", value: r => r.invoiced.toFixed(2) },
            { header: "Collected (NGN)", value: r => r.collected.toFixed(2) },
            { header: "Pending (NGN)", value: r => pending(r).toFixed(2) },
            {
                header: "Realization",
                value: r => formatPercent(ratio(r.collected, r.invoiced), 1),
            },
            { header: "Status", value: r => REVENUE_STATUS[r.status].label },
        ],
        report.rows,
    );

/* Earnings payout */

const net = (row: EarningsRow) => row.gross - row.deductions;

const EARNINGS_COLUMNS: ReportColumn<EarningsRow>[] = [
    {
        id: "carer",
        header: "Staff Name",
        cell: row => (
            <PersonCell
                name={row.carer.name}
                detail={row.carer.role}
                avatarUrl={row.carer.avatarUrl}
            />
        ),
        className: "min-w-52",
    },
    { id: "visits", header: "Completed Visits", cell: row => row.visits },
    { id: "hours", header: "Billable Hours", cell: row => hours(row.hours) },
    {
        id: "gross",
        header: "Gross Earnings",
        cell: row => formatMoney(row.gross),
    },
    {
        id: "deductions",
        header: "Deductions",
        cell: row => formatDeduction(row.deductions),
    },
    { id: "net", header: "Net Earnings", cell: row => formatMoney(net(row)) },
    {
        id: "status",
        header: "Payout Status",
        cell: row => <StatusBadge status={row.status} styles={PAYOUT_STATE} />,
        className: "whitespace-nowrap",
    },
];

export function EarningsView({
    report,
    period,
}: {
    report: EarningsReport;
    period: ReportPeriod;
}) {
    const paidOut = report.rows
        .filter(row => row.status === "PAID")
        .reduce((total, row) => total + net(row), 0);

    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total gross earnings (NGN)"
                    format="money"
                    value={report.gross}
                    hint="Capped hours × assigned pay band"
                />
                <MetricCard
                    label="Total deductions (NGN)"
                    format="money"
                    value={-report.deductions}
                    hint="Platform fee & statutory levies"
                />
                <MetricCard
                    label="Total net paid out (NGN)"
                    format="money"
                    value={paidOut}
                    hint="Disbursed to verified carer bank accounts"
                />
            </MetricGroup>
            {report.rows.length > 0 && (
                <>
                    <EarningsChart points={report.series} period={period} />
                    <ReportTable
                        title="Carer Earnings & Payout Ledger Summary"
                        description="Aggregated time & pay band figures"
                        columns={EARNINGS_COLUMNS}
                        rows={report.rows}
                        getRowId={row => row.carer.name}
                    />
                </>
            )}
        </>
    );
}

export const exportEarnings = (report: EarningsReport) =>
    downloadCsv(
        "earnings-payout.csv",
        [
            { header: "Staff name", value: r => r.carer.name },
            { header: "Role", value: r => r.carer.role },
            { header: "Completed visits", value: r => r.visits },
            { header: "Billable hours", value: r => r.hours.toFixed(1) },
            { header: "Gross earnings", value: r => r.gross.toFixed(2) },
            { header: "Deductions", value: r => r.deductions.toFixed(2) },
            { header: "Net earnings", value: r => net(r).toFixed(2) },
            {
                header: "Payout status",
                value: r => PAYOUT_STATE[r.status].label,
            },
        ],
        report.rows,
    );

/* Collection performance */

const successRate = (row: CollectionRow) =>
    ratio(row.successfulAttempts, row.attempts);

const COLLECTION_COLUMNS: ReportColumn<CollectionRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: row => row.patient.name,
        secondary: row => row.patient.code,
        className: "min-w-44",
    },
    {
        id: "mandate",
        header: "Mandate Ref",
        cell: row => row.mandateRef,
        className: "whitespace-nowrap",
    },
    { id: "attempts", header: "Attempts", cell: row => row.attempts },
    {
        id: "successful",
        header: "Successful (NGN)",
        cell: row => formatMoney(row.successful),
    },
    {
        id: "failed",
        header: "Failed (NGN)",
        cell: row => formatMoney(row.failed),
    },
    {
        id: "reason",
        header: "Failure Reason",
        cell: row =>
            row.reason ? (
                FAILURE_REASON_LABEL[row.reason]
            ) : (
                <NotYet label="No failures" />
            ),
        className: "min-w-44",
    },
    {
        id: "rate",
        header: "Success Rate",
        cell: row => (
            <Badge tone={successRateTone(successRate(row))} size="sm" dot>
                {formatPercent(successRate(row))}
            </Badge>
        ),
    },
];

export function CollectionView({ report }: { report: CollectionReport }) {
    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total collection attempts"
                    value={report.attempts}
                    hint="Scheduled & retry direct debit runs"
                />
                <MetricCard
                    label="Successful volume (NGN)"
                    format="money"
                    value={report.successful}
                    hint="Cleared into tenant settlement account"
                />
                <MetricCard
                    label="Collection success rate"
                    format="percent"
                    value={ratio(
                        report.successful,
                        report.successful + report.failed,
                    )}
                    hint="By collected NGN volume"
                />
            </MetricGroup>
            {report.rows.length > 0 && (
                <>
                    <div className="grid gap-6 lg:grid-cols-2">
                        <CollectionOutcomeCard report={report} />
                        <FailureReasonsCard report={report} />
                    </div>
                    <ReportTable
                        title="Patient Mandate Collection Performance"
                        description="Mandate-level debit success rates and primary rejection reasons"
                        columns={COLLECTION_COLUMNS}
                        rows={report.rows}
                        getRowId={row => row.mandateRef}
                    />
                </>
            )}
        </>
    );
}

export const exportCollection = (report: CollectionReport) =>
    downloadCsv(
        "collection-performance.csv",
        [
            { header: "Patient", value: r => r.patient.name },
            { header: "Patient code", value: r => r.patient.code },
            { header: "Mandate ref", value: r => r.mandateRef },
            { header: "Attempts", value: r => r.attempts },
            { header: "Successful (NGN)", value: r => r.successful.toFixed(2) },
            { header: "Failed (NGN)", value: r => r.failed.toFixed(2) },
            {
                header: "Failure reason",
                value: r => (r.reason ? FAILURE_REASON_LABEL[r.reason] : ""),
            },
            {
                header: "Success rate",
                value: r => formatPercent(successRate(r)),
            },
        ],
        report.rows,
    );
