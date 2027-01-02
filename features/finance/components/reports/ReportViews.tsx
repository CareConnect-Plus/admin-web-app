"use client";

import {
    ReportTable,
    type ReportColumn,
} from "@/components/patterns/report-table";
import { MetricCard, MetricGroup } from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import {
    NOT_RECORDED,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import { NotYet, PersonCell } from "@/features/finance/components/FinanceBits";
import { money, takenOff } from "@/features/finance/components/FinanceKit";
import { PAID_STATUS } from "@/features/finance/components/financeStatus";
import {
    CollectionOutcomeCard,
    FailureReasonsCard,
} from "@/features/finance/components/reports/CollectionCards";
import { MonthChart } from "@/features/finance/components/reports/ReportCharts";
import type {
    CollectionReport,
    CollectionReportRow,
    EarningsReport,
    EarningsReportRow,
    FinancePoint,
    RevenueReport,
    RevenueRow,
} from "@/features/finance/types";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";

/* The three reports (spec 0010 AC-27). A missing figure is never shown as 0. */

/** ASSUMED: the API's percents run from 0 to 100. */
const percent = (value: number | null) =>
    value === null ? NOT_RECORDED : formatPercent(value / 100, 1);

const less = (from: number | null, take: number | null) =>
    from === null || take === null ? null : from - take;

/** The months to draw. A point without a month has no place on the chart. */
const months = (
    chart: readonly FinancePoint[],
    amounts: (point: FinancePoint) => { a: number | null; b: number | null },
) =>
    chart.flatMap(point =>
        point.date ? [{ date: point.date, ...amounts(point) }] : [],
    );

/* Revenue summary */

const REVENUE_COLUMNS: ReportColumn<RevenueRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: row => row.patientName || NOT_RECORDED,
        className: "min-w-44",
    },
    {
        id: "invoices",
        header: "Invoices",
        cell: row => formatNumber(row.invoices),
    },
    {
        id: "invoiced",
        header: "Invoiced (NGN)",
        cell: row => money(row.invoiced),
    },
    {
        id: "collected",
        header: "Collected (NGN)",
        cell: row => money(row.collected),
    },
    { id: "pending", header: "Pending", cell: row => money(row.pending) },
    {
        id: "realization",
        header: "Realization",
        cell: row => percent(row.realizationPercent),
    },
    {
        id: "status",
        header: "Collection Status",
        cell: row => <StateBadge styles={PAID_STATUS} value={row.status} />,
        className: "whitespace-nowrap",
    },
];

export function RevenueView({ report }: { report: RevenueReport }) {
    const { rows } = report;
    const invoices = rows.reduce((total, row) => total + row.invoices, 0);
    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total invoiced (NGN)"
                    format="money"
                    value={report.invoiced}
                    hint={`Across ${formatNumber(invoices)} ${invoices === 1 ? "invoice" : "invoices"}`}
                />
                <MetricCard
                    label="Total collected (NGN)"
                    format="money"
                    value={report.collected}
                    hint="Paid by direct debit or by transfer"
                />
                <MetricCard
                    label="Outstanding balance (NGN)"
                    format="money"
                    value={report.outstanding}
                    hint="Invoiced and not paid yet"
                />
            </MetricGroup>
            {rows.length > 0 && (
                <>
                    <MonthChart
                        title="Invoiced vs. Collected Comparison"
                        labels={["Invoiced (NGN)", "Collected (NGN)"]}
                        main="b"
                        points={months(report.chart, ({ first, second }) => ({
                            a: first,
                            b: second,
                        }))}
                    />
                    <ReportTable
                        title="Revenue Breakdown by Patient Account"
                        columns={REVENUE_COLUMNS}
                        rows={rows}
                        getRowId={row =>
                            row.patientId ?? String(rows.indexOf(row))
                        }
                    />
                </>
            )}
        </>
    );
}

/* Earnings payout */

const EARNINGS_COLUMNS: ReportColumn<EarningsReportRow>[] = [
    {
        id: "carer",
        header: "Staff Name",
        cell: row => <PersonCell name={row.carerName || NOT_RECORDED} />,
        className: "min-w-52",
    },
    {
        id: "visits",
        header: "Completed Visits",
        cell: row => formatNumber(row.visits),
    },
    {
        id: "hours",
        header: "Billable Hours",
        cell: row => formatDuration(row.billableMinutes),
    },
    { id: "gross", header: "Gross Earnings", cell: row => money(row.gross) },
    {
        id: "deductions",
        header: "Deductions",
        cell: row => takenOff(row.deductions),
    },
    { id: "net", header: "Net Earnings", cell: row => money(row.net) },
    { id: "paidOut", header: "Paid Out", cell: row => money(row.paidOut) },
    {
        id: "status",
        header: "Payout Status",
        cell: row =>
            row.payoutStatus ? (
                <StateBadge styles={PAID_STATUS} value={row.payoutStatus} />
            ) : (
                NOT_RECORDED
            ),
        className: "whitespace-nowrap",
    },
];

export function EarningsView({ report }: { report: EarningsReport }) {
    const { rows } = report;
    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total gross earnings (NGN)"
                    format="money"
                    value={report.gross}
                    hint="Payable hours at each carer's pay band"
                />
                <MetricCard
                    label="Total deductions (NGN)"
                    format="money"
                    // Zero stays as it is: -0 would read "-₦0.00".
                    value={report.deductions && -report.deductions}
                    hint="Platform fee and tax"
                />
                <MetricCard
                    label="Total net earnings (NGN)"
                    format="money"
                    value={report.net}
                    hint="Some of this may not be paid out yet"
                />
            </MetricGroup>
            {rows.length > 0 && (
                <>
                    <MonthChart
                        title="Net Earnings and Deductions"
                        labels={["Net earnings", "Deductions"]}
                        main="a"
                        points={months(report.chart, ({ first, second }) => ({
                            // first is the gross, second the net.
                            a: second,
                            b: less(first, second),
                        }))}
                    />
                    <ReportTable
                        title="Carer Earnings & Payout Ledger Summary"
                        description="Visits, hours and pay for each carer"
                        columns={EARNINGS_COLUMNS}
                        rows={rows}
                        getRowId={row =>
                            row.carerId ?? String(rows.indexOf(row))
                        }
                    />
                </>
            )}
        </>
    );
}

/* Collection performance */

/** All good, mostly good, or failing often. */
const rateTone = (rate: number) =>
    rate >= 100 ? "success" : rate >= 75 ? "warning" : "danger";

const COLLECTION_COLUMNS: ReportColumn<CollectionReportRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: row => row.patientName || NOT_RECORDED,
        className: "min-w-44",
    },
    {
        id: "mandate",
        header: "Mandate Ref",
        cell: row => row.reference,
        className: "whitespace-nowrap",
    },
    {
        id: "attempts",
        header: "Attempts",
        cell: row => formatNumber(row.attempts),
    },
    {
        id: "successful",
        header: "Successful",
        cell: row => formatNumber(row.successful),
    },
    { id: "failed", header: "Failed", cell: row => formatNumber(row.failed) },
    {
        id: "reason",
        header: "Last Failure Reason",
        cell: row =>
            row.lastFailureReason ||
            (row.failed > 0 ? NOT_RECORDED : <NotYet label="No failures" />),
        className: "min-w-44",
    },
    {
        id: "rate",
        header: "Success Rate",
        cell: row =>
            row.successRate === null ? (
                NOT_RECORDED
            ) : (
                <Badge tone={rateTone(row.successRate)} size="sm" dot>
                    {percent(row.successRate)}
                </Badge>
            ),
    },
];

export function CollectionView({ report }: { report: CollectionReport }) {
    const { rows, successRate } = report;
    return (
        <>
            <MetricGroup>
                <MetricCard
                    label="Total collection attempts"
                    value={report.attempts}
                    hint="Direct debit runs, retries included"
                />
                <MetricCard
                    label="Successful volume (NGN)"
                    format="money"
                    value={report.successfulVolume}
                    hint="Collected by direct debit"
                />
                <MetricCard
                    label="Collection success rate"
                    format="percent"
                    value={successRate === null ? null : successRate / 100}
                    hint="By number of attempts"
                />
            </MetricGroup>
            {rows.length > 0 && (
                <>
                    <div className="grid gap-6 lg:grid-cols-2">
                        <CollectionOutcomeCard report={report} />
                        <FailureReasonsCard report={report} />
                    </div>
                    <ReportTable
                        title="Patient Mandate Collection Performance"
                        description="Attempts and results for each mandate"
                        columns={COLLECTION_COLUMNS}
                        rows={rows}
                        getRowId={row => row.mandateId ?? row.reference}
                    />
                </>
            )}
        </>
    );
}
