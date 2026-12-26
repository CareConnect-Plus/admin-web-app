"use client";

import { type ReportColumn } from "@/components/patterns/report-table";
import {
    Dash,
    FigureCard,
    PersonCell,
    StatusBadge,
    TwoLineCell,
    type StatusStyle,
} from "@/features/reports/components/ReportBits";
import type { CsvColumn } from "@/lib/csv";
import {
    GRACE_MINUTES,
    type CarerActivityReport,
    type CarerActivityRow,
    type IncidentRow,
    type IncidentSeverity,
    type IncidentSummaryReport,
    type InvestigationStatus,
    type MissedRow,
    type MissedVisitsReport,
    type OutcomeStatus,
    type PatientOutcomeRow,
    type PatientOutcomesReport,
    type VisitRow,
    type VisitStatus,
    type VisitSummaryReport,
} from "@/features/reports/stubs/operational";
import {
    formatDate,
    formatDuration,
    formatNumber,
    formatPercent,
} from "@/lib/format";

/*
 * Each Operational & care report (spec 0014): its four figures, its table
 * title, description, columns and CSV columns. Tones follow docs/design.md.
 */

export const VISIT_STATUS: Record<VisitStatus, StatusStyle> = {
    COMPLETED: { label: "Completed", tone: "success" },
    LATE: { label: "Late", tone: "warning" },
    MISSED: { label: "Missed", tone: "danger" },
};

export const OUTCOME_STATUS: Record<OutcomeStatus, StatusStyle> = {
    IMPROVING: { label: "Improving", tone: "info" },
    STABLE: { label: "Stable", tone: "success" },
    NEEDS_REVIEW: { label: "Needs review", tone: "warning" },
};

export const SEVERITY: Record<IncidentSeverity, StatusStyle> = {
    LOW: { label: "Low", tone: "info" },
    MEDIUM: { label: "Medium", tone: "warning" },
    HIGH: { label: "High", tone: "danger" },
    CRITICAL: { label: "Critical", tone: "danger" },
};

export const INVESTIGATION: Record<InvestigationStatus, StatusStyle> = {
    OPEN: { label: "Open", tone: "info" },
    UNDER_REVIEW: { label: "Under review", tone: "warning" },
    CLOSED: { label: "Closed", tone: "success" },
};

const hours = (value: number) =>
    `${value.toFixed(1)} ${value === 1 ? "hr" : "hrs"}`;

const percentOrDash = (value: number | null, digits = 0) =>
    value === null ? <Dash /> : formatPercent(value, digits);

const share = (part: number, whole: number) =>
    whole > 0 ? formatPercent(part / whole, 1) : formatPercent(0, 1);

const durationOrDash = (minutes: number | null) =>
    minutes === null ? (
        <Dash label="Did not happen" />
    ) : (
        formatDuration(minutes)
    );

/* Shared columns */

function patientColumn<Row extends { patient: VisitRow["patient"] }>(
    withPlan = false,
): ReportColumn<Row> {
    return {
        id: "patient",
        header: "Patient",
        cell: row => (
            <TwoLineCell
                primary={row.patient.name}
                secondary={
                    withPlan
                        ? `${row.patient.plan} • ${row.patient.code}`
                        : row.patient.code
                }
            />
        ),
        className: "min-w-40",
    };
}

function carerColumn<
    Row extends { carer: VisitRow["carer"] },
>(): ReportColumn<Row> {
    return {
        id: "carer",
        header: "Carer",
        cell: row => (
            <PersonCell name={row.carer.name} avatarUrl={row.carer.avatarUrl} />
        ),
    };
}

/* Visit summary */

export const VISIT_COLUMNS: ReportColumn<VisitRow>[] = [
    patientColumn<VisitRow>(),
    {
        id: "visit",
        header: "Visit ID",
        cell: row => (
            <TwoLineCell
                primary={row.visitId}
                secondary={formatDate(row.date)}
            />
        ),
    },
    {
        id: "duration",
        header: "Duration",
        cell: row => durationOrDash(row.durationMinutes),
        className: "whitespace-nowrap",
    },
    {
        id: "time",
        header: "Scheduled Time",
        cell: row => `${row.start}–${row.end}`,
        className: "whitespace-nowrap",
    },
    carerColumn<VisitRow>(),
    {
        id: "tasks",
        header: "Tasks",
        cell: row => `${row.tasksDone} of ${row.tasksTotal}`,
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: row => <StatusBadge status={row.status} styles={VISIT_STATUS} />,
    },
];

export const VISIT_CSV: CsvColumn<VisitRow>[] = [
    { header: "Patient", value: r => r.patient.name },
    { header: "Patient code", value: r => r.patient.code },
    { header: "Visit ID", value: r => r.visitId },
    { header: "Date", value: r => r.date },
    { header: "Duration (min)", value: r => r.durationMinutes },
    { header: "Scheduled start", value: r => r.start },
    { header: "Scheduled end", value: r => r.end },
    { header: "Carer", value: r => r.carer.name },
    { header: "Tasks done", value: r => r.tasksDone },
    { header: "Tasks total", value: r => r.tasksTotal },
    { header: "Status", value: r => VISIT_STATUS[r.status].label },
];

export function VisitFigures({ report }: { report: VisitSummaryReport }) {
    return (
        <>
            <FigureCard
                label="Total scheduled visits"
                figure={formatNumber(report.scheduled)}
                hint="Across active supervisor teams"
            />
            <FigureCard
                label="Completed visits"
                figure={formatNumber(report.completed)}
                hint={`${formatNumber(report.completed)} ${report.completed === 1 ? "visit" : "visits"} delivered`}
            />
            <FigureCard
                label="On-time arrival rate"
                figure={percentOrDash(report.onTimeRate, 1)}
                hint={`Within ${GRACE_MINUTES}-min grace window`}
            />
            <FigureCard
                label="Missed visits"
                figure={formatNumber(report.missed)}
                hint={`${share(report.missed, report.scheduled)} of scheduled visits`}
            />
        </>
    );
}

/* Carer activity */

export const CARER_COLUMNS: ReportColumn<CarerActivityRow>[] = [
    {
        id: "carer",
        header: "Carer",
        cell: row => (
            <PersonCell
                name={row.carer.name}
                detail={`${row.carer.staffType} • ${row.carer.code}`}
                avatarUrl={row.carer.avatarUrl}
            />
        ),
        className: "min-w-56",
    },
    {
        id: "supervisor",
        header: "Supervisor",
        cell: row => row.supervisor.name,
        className: "whitespace-nowrap",
    },
    { id: "scheduled", header: "Scheduled", cell: row => row.scheduled },
    { id: "completed", header: "Completed", cell: row => row.completed },
    { id: "missed", header: "Missed", cell: row => row.missed },
    {
        id: "punctuality",
        header: "Punctuality %",
        cell: row => formatPercent(row.punctuality),
    },
    {
        id: "hours",
        header: "Total Care Hours",
        cell: row => hours(row.careHours),
        className: "whitespace-nowrap",
    },
];

export const CARER_CSV: CsvColumn<CarerActivityRow>[] = [
    { header: "Carer", value: r => r.carer.name },
    { header: "Staff type", value: r => r.carer.staffType },
    { header: "Carer code", value: r => r.carer.code },
    { header: "Supervisor", value: r => r.supervisor.name },
    { header: "Scheduled", value: r => r.scheduled },
    { header: "Completed", value: r => r.completed },
    { header: "Missed", value: r => r.missed },
    { header: "Punctuality %", value: r => Math.round(r.punctuality * 100) },
    { header: "Total care hours", value: r => r.careHours },
];

export function CarerFigures({ report }: { report: CarerActivityReport }) {
    return (
        <>
            <FigureCard
                label="Active carers deployed"
                figure={formatNumber(report.activeCarers)}
                hint="With scheduled visits in period"
            />
            <FigureCard
                label="Total care hours delivered"
                figure={hours(report.careHours)}
                hint="Operational hours only"
            />
            <FigureCard
                label="Visits completed by staff"
                figure={formatNumber(report.completed)}
                hint="Signed off at patient checkout"
            />
            <FigureCard
                label="Average carer punctuality"
                figure={percentOrDash(report.punctuality)}
                hint="On-time arrival benchmark"
            />
        </>
    );
}

/* Patient outcomes */

export const OUTCOME_COLUMNS: ReportColumn<PatientOutcomeRow>[] = [
    patientColumn<PatientOutcomeRow>(true),
    {
        id: "supervisor",
        header: "Supervisor",
        cell: row => row.supervisor.name,
        className: "whitespace-nowrap",
    },
    { id: "visits", header: "Visits Received", cell: row => row.visits },
    {
        id: "goals",
        header: "Care Plan Goals Met",
        cell: row => formatPercent(row.goalsMet),
    },
    {
        id: "adl",
        header: "ADL Completion",
        cell: row => formatPercent(row.adlCompletion),
    },
    { id: "escalations", header: "Escalations", cell: row => row.escalations },
    {
        id: "status",
        header: "Outcome Status",
        cell: row => (
            <StatusBadge status={row.status} styles={OUTCOME_STATUS} />
        ),
    },
];

export const OUTCOME_CSV: CsvColumn<PatientOutcomeRow>[] = [
    { header: "Patient", value: r => r.patient.name },
    { header: "Care plan", value: r => r.patient.plan },
    { header: "Patient code", value: r => r.patient.code },
    { header: "Supervisor", value: r => r.supervisor.name },
    { header: "Visits received", value: r => r.visits },
    {
        header: "Care plan goals met %",
        value: r => Math.round(r.goalsMet * 100),
    },
    {
        header: "ADL completion %",
        value: r => Math.round(r.adlCompletion * 100),
    },
    { header: "Escalations", value: r => r.escalations },
    { header: "Outcome status", value: r => OUTCOME_STATUS[r.status].label },
];

export function OutcomeFigures({ report }: { report: PatientOutcomesReport }) {
    return (
        <>
            <FigureCard
                label="Patients monitored"
                figure={formatNumber(report.patients)}
                hint="Active care plans in window"
            />
            <FigureCard
                label="Avg care plan goals met"
                figure={percentOrDash(report.goalsMet)}
                hint="Clinical milestone attainment"
            />
            <FigureCard
                label="Avg ADL completion rate"
                figure={percentOrDash(report.adlCompletion)}
                hint="Activities of daily living"
            />
            <FigureCard
                label="Plans flagged for review"
                figure={formatNumber(report.flagged)}
                hint="Supervisor clinical check"
            />
        </>
    );
}

/* Missed visits */

export const MISSED_COLUMNS: ReportColumn<MissedRow>[] = [
    patientColumn<MissedRow>(),
    {
        id: "visit",
        header: "Visit ID",
        cell: row => (
            <TwoLineCell
                primary={row.visitId}
                secondary={formatDate(row.date)}
            />
        ),
    },
    {
        id: "duration",
        header: "Duration",
        cell: row => durationOrDash(row.durationMinutes),
        className: "whitespace-nowrap",
    },
    carerColumn<MissedRow>(),
    {
        id: "supervisor",
        header: "Supervisor",
        cell: row => (
            <PersonCell
                name={row.missed.supervisor.name}
                avatarUrl={row.missed.supervisor.avatarUrl}
            />
        ),
    },
    {
        id: "cause",
        header: "Missed Root Cause",
        cell: row => row.missed.cause,
        className: "min-w-48",
    },
    {
        id: "status",
        header: "Status",
        cell: row => <StatusBadge status={row.status} styles={VISIT_STATUS} />,
    },
];

export const MISSED_CSV: CsvColumn<MissedRow>[] = [
    { header: "Patient", value: r => r.patient.name },
    { header: "Patient code", value: r => r.patient.code },
    { header: "Visit ID", value: r => r.visitId },
    { header: "Date", value: r => r.date },
    { header: "Carer", value: r => r.carer.name },
    { header: "Supervisor", value: r => r.missed.supervisor.name },
    { header: "Missed root cause", value: r => r.missed.cause },
    { header: "Covered", value: r => (r.missed.covered ? "Yes" : "No") },
];

export function MissedFigures({ report }: { report: MissedVisitsReport }) {
    return (
        <>
            <FigureCard
                label="Total missed visits"
                figure={formatNumber(report.total)}
                hint="In selected reporting window"
            />
            <FigureCard
                label="Rescheduled / Relief covered"
                figure={
                    <>
                        <span aria-hidden="true">
                            {formatNumber(report.covered)} /{" "}
                            {formatNumber(report.total)}
                        </span>
                        <span className="sr-only">
                            {formatNumber(report.covered)} of{" "}
                            {formatNumber(report.total)}
                        </span>
                    </>
                }
                hint="Continuity of care restored"
            />
            <FigureCard
                label="Carer-Related absence"
                figure={formatNumber(report.carerRelated)}
                hint="Illness or transit disruption"
            />
            <FigureCard
                label="Patient / Hospitalization"
                figure={formatNumber(report.patientRelated)}
                hint="Outpatient or family notice"
            />
        </>
    );
}

/* Incident summary */

export const INCIDENT_COLUMNS: ReportColumn<IncidentRow>[] = [
    patientColumn<IncidentRow>(),
    {
        id: "incident",
        header: "Incident ID",
        cell: row => (
            <TwoLineCell
                primary={row.incidentId}
                secondary={formatDate(row.date)}
            />
        ),
    },
    {
        id: "category",
        header: "Category",
        cell: row => row.category,
        className: "min-w-40",
    },
    {
        id: "severity",
        header: "Severity",
        cell: row => <StatusBadge status={row.severity} styles={SEVERITY} />,
    },
    carerColumn<IncidentRow>(),
    {
        id: "supervisor",
        header: "Supervisor",
        cell: row => (
            <PersonCell
                name={row.supervisor.name}
                avatarUrl={row.supervisor.avatarUrl}
            />
        ),
    },
    {
        id: "investigation",
        header: "Investigation",
        cell: row => (
            <StatusBadge status={row.investigation} styles={INVESTIGATION} />
        ),
    },
];

export const INCIDENT_CSV: CsvColumn<IncidentRow>[] = [
    { header: "Patient", value: r => r.patient.name },
    { header: "Patient code", value: r => r.patient.code },
    { header: "Incident ID", value: r => r.incidentId },
    { header: "Date", value: r => r.date },
    { header: "Category", value: r => r.category },
    { header: "Severity", value: r => SEVERITY[r.severity].label },
    { header: "Carer", value: r => r.carer.name },
    { header: "Supervisor", value: r => r.supervisor.name },
    {
        header: "Investigation",
        value: r => INVESTIGATION[r.investigation].label,
    },
];

export function IncidentFigures({ report }: { report: IncidentSummaryReport }) {
    return (
        <>
            <FigureCard
                label="Total logged incidents"
                figure={formatNumber(report.total)}
                hint="Safety & clinical events"
            />
            <FigureCard
                label="High / Critical severity"
                figure={formatNumber(report.severe)}
                hint="Immediate governance escalation"
            />
            <FigureCard
                label="Open / Under review"
                figure={formatNumber(report.open)}
                hint="Active supervisor investigation"
            />
            <FigureCard
                label="Closed & Resolved"
                figure={formatNumber(report.closed)}
                hint="Corrective action verified"
            />
        </>
    );
}
