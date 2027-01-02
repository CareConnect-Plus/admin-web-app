"use client";

import type { ReportColumn } from "@/components/patterns/report-table";
import { eventTitle } from "@/features/clinical/components/ClinicalBits";
import {
    Dash,
    FigureCard,
    PersonCell,
    StatusBadge,
    TwoLineCell,
    type StatusStyle,
} from "@/features/reports/components/ReportBits";
import type { CareRow, CareSummary } from "@/features/reports/lib/careFields";
import type { CareReport } from "@/features/reports/types";
import { VISIT_STATUS } from "@/features/visits/visitLabels";
import {
    formatDate,
    formatDuration,
    formatNumber,
    formatPercent,
    formatTime,
} from "@/lib/format";

/*
 * Each Operational & care report (spec 0014): its table title, description and
 * columns, and its four figures. Tones follow docs/design.md. Every field can
 * be null, which shows a dash, never a 0.
 */

/** What one report shows. */
type CareView<R extends CareReport> = {
    label: string;
    title: string;
    description: string;
    emptyText: string;
    /** The start of the exported file's name. */
    file: string;
    columns: readonly ReportColumn<CareRow<R>>[];
    figures: (summary: CareSummary<R>) => readonly Figure[];
};
type Figure = { label: string; figure: React.ReactNode; hint: string };

/* The status words are ASSUMED: the API docs list none for these reports. */
const VISIT_STYLES = {
    ...VISIT_STATUS,
    LATE: { label: "Late", tone: "warning" },
    MISSED: { label: "Missed", tone: "danger" },
} satisfies Record<string, StatusStyle>;

const OUTCOME_STYLES = {
    IMPROVING: { label: "Improving", tone: "info" },
    STABLE: { label: "Stable", tone: "success" },
    NEEDS_REVIEW: { label: "Needs review", tone: "warning" },
} satisfies Record<string, StatusStyle>;

const SEVERITY_STYLES = {
    LOW: { label: "Low", tone: "info" },
    MEDIUM: { label: "Medium", tone: "warning" },
    HIGH: { label: "High", tone: "danger" },
    CRITICAL: { label: "Critical", tone: "danger" },
} satisfies Record<string, StatusStyle>;

const INVESTIGATION_STYLES = {
    OPEN: { label: "Open", tone: "info" },
    UNDER_REVIEW: { label: "Under review", tone: "warning" },
    RESOLVED: { label: "Resolved", tone: "success" },
    CLOSED: { label: "Closed", tone: "success" },
} satisfies Record<string, StatusStyle>;

/** The value in its format, or a dash. */
const or = (
    value: number | null,
    format: (value: number) => string = formatNumber,
) => (value === null ? <Dash /> : format(value));
const words = (value: string | null) => value || <Dash />;
/** The API's 94.2 is "94.2%". ASSUMED: 0 to 100, as in Finance. */
const percent =
    (digits = 0) =>
    (value: number) =>
        formatPercent(value / 100, digits);
const hours = (value: number) =>
    `${value.toFixed(1)} ${value === 1 ? "hr" : "hrs"}`;
/** A bad date from the server shows a dash and does not break the page. */
const when = (value: string | null, format: (value: string) => string) =>
    value === null || Number.isNaN(Date.parse(value)) ? (
        <Dash />
    ) : (
        format(value)
    );

/* Shared columns */

const patient = {
    id: "patient",
    header: "Patient",
    cell: (row: { patientName: string | null; patientCode: string | null }) => (
        <TwoLineCell
            primary={words(row.patientName)}
            secondary={row.patientCode}
        />
    ),
    className: "min-w-40",
};

const person = (name: string | null, detail?: string) =>
    name === null ? <Dash /> : <PersonCell name={name} detail={detail} />;

const carer = {
    id: "carer",
    header: "Carer",
    cell: (row: { carerName: string | null }) => person(row.carerName),
};
const supervisor = {
    id: "supervisor",
    header: "Supervisor",
    cell: (row: { supervisorName: string | null }) =>
        person(row.supervisorName),
};
const supervisorName = {
    ...supervisor,
    cell: (row: { supervisorName: string | null }) => words(row.supervisorName),
    className: "whitespace-nowrap",
};
const visit = {
    id: "visit",
    header: "Visit ID",
    cell: (row: { visitRef: string | null; scheduledStart: string | null }) => (
        <TwoLineCell
            primary={words(row.visitRef)}
            secondary={when(row.scheduledStart, formatDate)}
        />
    ),
};

export const CARE_VIEWS: { [R in CareReport]: CareView<R> } = {
    visits: {
        label: "Visit summary",
        title: "Visit Summary",
        description:
            "Scheduled vs. actual visit execution, task completion, and punctuality status.",
        emptyText:
            "Visit summary reports will appear here once visits have been recorded for the selected period.",
        file: "visit-summary",
        columns: [
            patient,
            visit,
            {
                id: "duration",
                header: "Duration",
                cell: row => or(row.actualMinutes, formatDuration),
                className: "whitespace-nowrap",
            },
            {
                id: "time",
                header: "Scheduled Time",
                cell: row => (
                    <>
                        {when(row.scheduledStart, formatTime)}–
                        {when(row.scheduledEnd, formatTime)}
                    </>
                ),
                className: "whitespace-nowrap",
            },
            carer,
            {
                id: "tasks",
                header: "Tasks",
                cell: row => (
                    <>
                        {or(row.tasksCompleted)} of {or(row.tasksTotal)}
                    </>
                ),
                className: "whitespace-nowrap",
            },
            {
                id: "status",
                header: "Status",
                cell: row => (
                    <StatusBadge status={row.status} styles={VISIT_STYLES} />
                ),
            },
        ],
        figures: summary => [
            {
                label: "Total scheduled visits",
                figure: or(summary.scheduled),
                hint: "Across active supervisor teams",
            },
            {
                label: "Completed visits",
                figure: or(summary.completed),
                hint: "Delivered in the period",
            },
            {
                label: "On-time arrival rate",
                figure: or(summary.onTimePercent, percent(1)),
                hint: "Arrived within the grace period",
            },
            {
                label: "Missed visits",
                figure: or(summary.missed),
                hint:
                    summary.scheduled && summary.missed !== null
                        ? `${formatPercent(summary.missed / summary.scheduled, 1)} of scheduled visits`
                        : "Of scheduled visits",
            },
        ],
    },
    carers: {
        label: "Carer activity",
        title: "Carer Activity Summary",
        description:
            "Workforce utilization, punctuality %, and total care hours delivered (financial pay rates excluded).",
        emptyText:
            "Carer activity will appear here once carers have scheduled visits in the selected period.",
        file: "carer-activity",
        columns: [
            {
                ...carer,
                cell: row =>
                    person(
                        row.carerName,
                        [row.staffTypeName, row.carerCode]
                            .filter(Boolean)
                            .join(" • "),
                    ),
                className: "min-w-56",
            },
            supervisorName,
            {
                id: "scheduled",
                header: "Scheduled",
                cell: row => or(row.scheduled),
            },
            {
                id: "completed",
                header: "Completed",
                cell: row => or(row.completed),
            },
            { id: "missed", header: "Missed", cell: row => or(row.missed) },
            {
                id: "punctuality",
                header: "Punctuality %",
                cell: row => or(row.punctualityPercent, percent()),
            },
            {
                id: "hours",
                header: "Total Care Hours",
                cell: row => or(row.careHours, hours),
                className: "whitespace-nowrap",
            },
        ],
        figures: summary => [
            {
                label: "Active carers deployed",
                figure: or(summary.activeCarers),
                hint: "With scheduled visits in period",
            },
            {
                label: "Total care hours delivered",
                figure: or(summary.careHours, hours),
                hint: "Operational hours only",
            },
            {
                label: "Visits completed by staff",
                figure: or(summary.completedVisits),
                hint: "Signed off at patient checkout",
            },
            {
                label: "Average carer punctuality",
                figure: or(summary.punctualityPercent, percent()),
                hint: "On-time arrival benchmark",
            },
        ],
    },
    outcomes: {
        label: "Patient outcomes",
        title: "Patient Outcomes Summary",
        description:
            "Care plan milestone progress, ADL completion, and clinical escalation status.",
        emptyText:
            "Patient outcomes will appear here once care plans have activity in the selected period.",
        file: "patient-outcomes",
        columns: [
            {
                ...patient,
                cell: row => (
                    <TwoLineCell
                        primary={words(row.patientName)}
                        secondary={[row.planName, row.patientCode]
                            .filter(Boolean)
                            .join(" • ")}
                    />
                ),
            },
            supervisorName,
            {
                id: "visits",
                header: "Visits Received",
                cell: row => or(row.visits),
            },
            {
                id: "goals",
                header: "Care Plan Goals Met",
                cell: row => or(row.goalsMetPercent, percent()),
            },
            {
                id: "adl",
                header: "ADL Completion",
                cell: row => or(row.adlCompletionPercent, percent()),
            },
            {
                id: "escalations",
                header: "Escalations",
                cell: row => or(row.escalations),
            },
            {
                id: "status",
                header: "Outcome Status",
                cell: row => (
                    <StatusBadge status={row.status} styles={OUTCOME_STYLES} />
                ),
            },
        ],
        figures: summary => [
            {
                label: "Patients monitored",
                figure: or(summary.patients),
                hint: "Active care plans in window",
            },
            {
                label: "Avg care plan goals met",
                figure: or(summary.goalsMetPercent, percent()),
                hint: "Clinical milestone attainment",
            },
            {
                label: "Avg ADL completion rate",
                figure: or(summary.adlCompletionPercent, percent()),
                hint: "Activities of daily living",
            },
            {
                label: "Plans flagged for review",
                figure: or(summary.flagged),
                hint: "Supervisor clinical check",
            },
        ],
    },
    "missed-visits": {
        label: "Missed visits",
        title: "Missed Visits Log",
        description:
            "Unattended visits, documented root causes, and relief/rescheduling follow-up.",
        emptyText: "No visits were missed in the selected period.",
        file: "missed-visits",
        columns: [
            patient,
            visit,
            {
                id: "duration",
                header: "Planned Duration",
                cell: row => or(row.scheduledMinutes, formatDuration),
                className: "whitespace-nowrap",
            },
            carer,
            supervisor,
            {
                id: "cause",
                header: "Missed Root Cause",
                cell: row => words(row.reason && eventTitle(row.reason)),
                className: "min-w-48",
            },
            {
                id: "status",
                header: "Status",
                cell: row => (
                    <StatusBadge status={row.status} styles={VISIT_STYLES} />
                ),
            },
        ],
        figures: summary => [
            {
                label: "Total missed visits",
                figure: or(summary.total),
                hint: "In selected reporting window",
            },
            {
                label: "Rescheduled / Relief covered",
                figure: (
                    <>
                        {or(summary.covered)}
                        <span aria-hidden="true"> / </span>
                        <span className="sr-only"> of </span>
                        {or(summary.total)}
                    </>
                ),
                hint: "Continuity of care restored",
            },
            {
                label: "Carer-Related absence",
                figure: or(summary.carerRelated),
                hint: "Illness or transit disruption",
            },
            {
                label: "Patient / Hospitalization",
                figure: or(summary.patientRelated),
                hint: "Outpatient or family notice",
            },
        ],
    },
    incidents: {
        label: "Incident summary",
        title: "Incident Summary",
        description:
            "Safety events, clinical escalations, severity grading, and investigation status.",
        emptyText: "No incidents were logged in the selected period.",
        file: "incident-summary",
        columns: [
            patient,
            {
                id: "incident",
                header: "Incident ID",
                cell: row => (
                    <TwoLineCell
                        primary={words(row.reference)}
                        secondary={when(row.occurredAt, formatDate)}
                    />
                ),
            },
            {
                id: "category",
                header: "Category",
                cell: row => words(row.category && eventTitle(row.category)),
                className: "min-w-40",
            },
            {
                id: "severity",
                header: "Severity",
                cell: row => (
                    <StatusBadge
                        status={row.severity}
                        styles={SEVERITY_STYLES}
                    />
                ),
            },
            carer,
            supervisor,
            {
                id: "investigation",
                header: "Investigation",
                cell: row => (
                    <StatusBadge
                        status={row.status}
                        styles={INVESTIGATION_STYLES}
                    />
                ),
            },
        ],
        figures: summary => [
            {
                label: "Total logged incidents",
                figure: or(summary.total),
                hint: "Safety & clinical events",
            },
            {
                label: "High / Critical severity",
                figure: or(summary.highSeverity),
                hint: "Immediate governance escalation",
            },
            {
                label: "Open / Under review",
                figure: or(summary.open),
                hint: "Active supervisor investigation",
            },
            {
                label: "Closed & Resolved",
                figure: or(summary.closed),
                hint: "Corrective action verified",
            },
        ],
    },
};

/** A report's four figure cards. */
export function CareFigures({ figures }: { figures: readonly Figure[] }) {
    return figures.map(({ label, figure, hint }) => (
        <FigureCard key={label} label={label} figure={figure} hint={hint} />
    ));
}
