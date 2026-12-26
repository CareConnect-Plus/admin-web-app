"use client";

import { ArrowRightIcon, HeartPulseIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { comingSoon } from "@/features/clinical/components/ClinicalBits";
import { EWS_STATUS } from "@/features/clinical/components/clinicalStatus";
import {
    EWS_GAP_HOURS,
    EWS_NOW,
    EWS_STUB,
    type EwsRecord,
} from "@/features/clinical/stubs/ews";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const TABS: FinanceTab<EwsRecord>[] = [
    { value: "all", label: "All" },
    {
        value: "within",
        label: "Within threshold",
        match: r => r.alertStatus === "WITHIN",
    },
    {
        value: "breach",
        label: "Threshold breach",
        match: r => r.alertStatus === "BREACH",
    },
    {
        value: "gap",
        label: "Data gap",
        match: r => r.alertStatus === "DATA_GAP",
    },
];

/** "3 → 5 → 7", read as "3, then 5, then 7". */
export function ScoreTrend({ trend }: { trend: readonly number[] }) {
    if (trend.length === 0) return <>Unavailable</>;
    return (
        <span
            role="img"
            aria-label={trend.join(", then ")}
            className="inline-flex items-center gap-1 tabular-nums"
        >
            {trend.map((score, index) => (
                <span key={index} className="inline-flex items-center gap-1">
                    {index > 0 && (
                        <ArrowRightIcon
                            aria-hidden="true"
                            className="size-3.5"
                        />
                    )}
                    {score}
                </span>
            ))}
        </span>
    );
}

/** "09:40 · 5m ago", against the stub's reading time. */
const sinceReading = (at: string) => {
    const minutes =
        (new Date(EWS_NOW).getTime() - new Date(at).getTime()) / 60_000; // STUB: EWS_NOW becomes Date.now()
    return `${formatTime(at)} · ${formatDuration(minutes)} ago`;
};

const columns: DataTableColumn<EwsRecord>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: r => <span className="font-medium">{r.patient.name}</span>,
        secondary: r => r.patient.code,
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "score",
        header: "Latest Score",
        cell: r =>
            r.latestScore === null ? (
                <NotYet label="No recent score" />
            ) : (
                r.latestScore
            ),
    },
    {
        id: "trend",
        header: "Score Trend",
        cell: r => <ScoreTrend trend={r.trend} />,
        className: "whitespace-nowrap",
    },
    {
        id: "date",
        header: "Last Reading Date",
        cell: r => formatDate(r.lastReadingAt),
        className: "whitespace-nowrap",
    },
    {
        id: "time",
        header: "Last Reading Timestamp",
        cell: r => sinceReading(r.lastReadingAt),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Alert Status",
        cell: r => <StatusBadge status={r.alertStatus} styles={EWS_STATUS} />,
    },
];

/**
 * EWS/NEWS2 Dashboard (spec 0011): score totals across active patients and
 * each patient's latest NEWS2. UI only.
 */
export function EwsScreen() {
    const rows = EWS_STUB; // STUB: becomes the EWS query
    const count = (status: EwsRecord["alertStatus"]) =>
        rows.filter(r => r.alertStatus === status).length;
    const thresholdsPending = true; // STUB: becomes the threshold sign off state

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="EWS/NEWS2 Dashboard"
                description="Monitor early warning scores across all active patients."
                actions={
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        <Button
                            size="lg"
                            onClick={() => comingSoon("Threshold settings")}
                        >
                            Threshold Settings
                            <ArrowRightIcon
                                data-icon="inline-end"
                                aria-hidden="true"
                            />
                        </Button>
                    </Can>
                }
            />

            {thresholdsPending && rows.length > 0 && (
                <Alert
                    tone="warning"
                    title="Clinical thresholds pending sign-off"
                />
            )}

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Up-to-date Readings"
                    value={rows.length - count("DATA_GAP")}
                    hint={`Readings within ${EWS_GAP_HOURS} hours`}
                />
                <MetricCard
                    label="Data gaps"
                    value={count("DATA_GAP")}
                    hint={`No reading in the last ${EWS_GAP_HOURS} hours`}
                />
                <MetricCard
                    label="Threshold breaches"
                    value={count("BREACH")}
                    hint="Require clinical review"
                />
                <MetricCard
                    label="Active monitored patients"
                    value={rows.length}
                    hint="Showing all active patients"
                />
            </MetricGroup>

            <FinanceTable
                label="Early warning scores"
                prefix="ews"
                tabs={TABS}
                columns={columns}
                rows={rows}
                pageSize={6}
                getRowId={r => r.patient.id}
                getRowHref={r =>
                    `/clinical/ews/${encodeURIComponent(r.patient.id)}`
                }
                getRowLabel={r => `${r.patient.name}, ${r.patient.code}`}
                getDate={r => r.lastReadingAt}
                dateLabel="Last reading"
                empty={{
                    icon: HeartPulseIcon,
                    title: "No EWS / NEWS2 yet",
                    text: "No EWS/NEWS2 readings available yet. Patient scores and alerts will appear here once readings are recorded.",
                }}
            />
        </div>
    );
}
