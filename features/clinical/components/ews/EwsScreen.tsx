"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon, HeartPulseIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { clinicalQueries } from "@/features/clinical/api/clinicalQueries";
import {
    NOT_RECORDED,
    StateBadge,
    patientTitle,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { EWS_STATUS } from "@/features/clinical/components/clinicalStatus";
import { ThresholdsDialog } from "@/features/clinical/components/ews/ThresholdsDialog";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import type { EwsRow, EwsStatus } from "@/features/clinical/types";
import { NotYet } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate, formatDuration, formatTime } from "@/lib/format";

const TABS: readonly ClinicalTab<EwsStatus>[] = [
    { value: "all", label: "All" },
    { value: "within", label: "Within threshold", status: "WITHIN_THRESHOLD" },
    { value: "breach", label: "Threshold breach", status: "THRESHOLD_BREACH" },
    { value: "gap", label: "Data gap", status: "DATA_GAP" },
];

/** "3 → 5 → 7", read as "3, then 5, then 7". */
function ScoreTrend({ trend }: { trend: readonly number[] }) {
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

/** "09:40 · 5m ago" */
const sinceReading = (at: string, now = new Date()) =>
    `${formatTime(at)} · ${formatDuration((now.getTime() - Date.parse(at)) / 60_000)} ago`;

const COLUMNS: DataTableColumn<EwsRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: row => <span className="font-medium">{patientTitle(row)}</span>,
        secondary: row => row.patientName && row.patientCode,
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "score",
        header: "Latest Score",
        cell: row => row.latestScore ?? <NotYet label="No recent score" />,
    },
    {
        id: "trend",
        header: "Score Trend",
        cell: row => <ScoreTrend trend={row.trend} />,
        className: "whitespace-nowrap",
    },
    {
        id: "date",
        header: "Last Reading Date",
        cell: row => (row.readAt ? formatDate(row.readAt) : NOT_RECORDED),
        className: "whitespace-nowrap",
    },
    {
        id: "time",
        header: "Last Reading Timestamp",
        cell: row =>
            row.readAt ? (
                sinceReading(row.readAt)
            ) : (
                <NotYet label={NOT_RECORDED} />
            ),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Alert Status",
        cell: row => <StateBadge styles={EWS_STATUS} value={row.status} />,
    },
];

/**
 * EWS/NEWS2 Dashboard (spec 0011): the figures, each patient's latest early
 * warning score, and the thresholds that decide what counts as a breach.
 */
export function EwsScreen() {
    const [editing, setEditing] = React.useState(false);
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="EWS/NEWS2 Dashboard"
                description="Monitor early warning scores across all active patients."
                actions={
                    <Can permission="CLINICAL_MANAGEMENT.configure">
                        <Button size="lg" onClick={() => setEditing(true)}>
                            Threshold Settings
                            <ArrowRightIcon
                                data-icon="inline-end"
                                aria-hidden="true"
                            />
                        </Button>
                    </Can>
                }
            />
            <ListBoundary label="early warning scores">
                <Scores />
            </ListBoundary>
            <ThresholdsDialog open={editing} onOpenChange={setEditing} />
        </div>
    );
}

function Scores() {
    const params = useTableParams({
        prefix: "ews",
        tabs: tabValues(TABS),
        sortableFields: [],
    });
    const search = useTableSearch(params);
    const summary = useQuery(clinicalQueries.ewsSummary());
    const list = useQuery(
        clinicalQueries.scores(listParams(TABS, params, search.search)),
    );
    const thresholds = isAccessDenied(summary.error)
        ? undefined
        : summary.data?.thresholds;
    const limit = thresholds
        ? `${thresholds.dataGapHours} hours`
        : "the saved time limit";

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            {thresholds && !thresholds.signedOff && (
                <Alert
                    tone="warning"
                    title="Clinical thresholds pending sign off"
                >
                    The starting values are in use until a clinician saves the
                    threshold settings.
                </Alert>
            )}
            <ClinicalFigures
                label="score figures"
                query={summary}
                figures={[
                    {
                        label: "Up-to-date Readings",
                        value: s => s.upToDate,
                        hint: `Readings within ${limit}`,
                    },
                    {
                        label: "Data gaps",
                        value: s => s.dataGaps,
                        hint: `No reading in ${limit}`,
                    },
                    {
                        label: "Threshold breaches",
                        value: s => s.breaches,
                        hint: "Require clinical review",
                    },
                    {
                        label: "Active monitored patients",
                        value: s => s.monitored,
                        hint: "All active patients",
                    },
                ]}
            />
            <ClinicalList
                label="Early warning scores"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search patients"
                tabs={TABS}
                columns={COLUMNS}
                getRowId={row =>
                    row.patientId ?? row.patientCode ?? String(row.readAt)
                }
                // No id, no link.
                getRowHref={({ patientId }) =>
                    patientId
                        ? `/clinical/ews/${encodeURIComponent(patientId)}`
                        : ""
                }
                empty={{
                    icon: HeartPulseIcon,
                    title: "No EWS / NEWS2 yet",
                    text: "No EWS/NEWS2 readings available yet. Patient scores and alerts will appear here once readings are recorded.",
                }}
            />
        </>
    );
}
