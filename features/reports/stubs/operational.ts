/*
 * Placeholder rows for Operational & Care Delivery Reports (spec 0014). Every
 * value is a stub until the reporting endpoints exist: the API will return
 * each report's rows and totals for the chosen period. Dated rows carry how
 * many days ago they happened, so each period keeps only its own rows. The
 * missed visits log is the missed rows of the visit summary, so the two agree.
 */

import {
    daysAgo,
    inWindow,
    windowForPeriod,
    type ReportPeriod,
} from "@/features/reports/lib/period";
import {
    CARERS,
    PATIENTS,
    SUPERVISORS,
    type ReportCarer,
    type ReportPatient,
    type ReportPerson,
} from "@/features/reports/stubs/people";

export type OperationalReportType =
    "visits" | "carers" | "outcomes" | "missed" | "incidents";

/** ASSUMED: arriving within this many minutes of the start counts as on time. */
export const GRACE_MINUTES = 15;

/* Visit summary and missed visits */

export type VisitStatus = "COMPLETED" | "LATE" | "MISSED";

export type MissedCause = "CARER" | "PATIENT";

export type VisitRow = {
    visitId: string;
    /** ISO day of the visit. */
    date: string;
    patient: ReportPatient;
    carer: ReportCarer;
    /** Scheduled start and end, 24 hour. */
    start: string;
    end: string;
    /** Minutes on site, or null when the visit did not happen. */
    durationMinutes: number | null;
    tasksDone: number;
    tasksTotal: number;
    status: VisitStatus;
    /** Only on missed visits. */
    missed?: {
        supervisor: ReportPerson;
        cause: string;
        causeType: MissedCause;
        /** Rescheduled, or covered by a relief carer. */
        covered: boolean;
    };
};

type VisitSeed = Omit<VisitRow, "date"> & { daysAgo: number };

const VISIT_SEEDS: VisitSeed[] = [
    {
        visitId: "VIS-00124",
        daysAgo: 1,
        patient: PATIENTS.amina,
        carer: CARERS.sarah,
        start: "08:00",
        end: "09:00",
        durationMinutes: 65,
        tasksDone: 6,
        tasksTotal: 6,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00123",
        daysAgo: 3,
        patient: PATIENTS.oluwole,
        carer: CARERS.esther,
        start: "10:00",
        end: "11:00",
        durationMinutes: 60,
        tasksDone: 5,
        tasksTotal: 6,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00122",
        daysAgo: 17,
        patient: PATIENTS.grace,
        carer: CARERS.sola,
        start: "08:00",
        end: "09:00",
        durationMinutes: null,
        tasksDone: 0,
        tasksTotal: 4,
        status: "MISSED",
        missed: {
            supervisor: SUPERVISORS.ngoziN,
            cause: "Carer sudden illness",
            causeType: "CARER",
            covered: true,
        },
    }, // STUB:
    {
        visitId: "VIS-00121",
        daysAgo: 20,
        patient: PATIENTS.musa,
        carer: CARERS.gbemi,
        start: "10:00",
        end: "11:00",
        durationMinutes: 55,
        tasksDone: 7,
        tasksTotal: 7,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00120",
        daysAgo: 24,
        patient: PATIENTS.ngozi,
        carer: CARERS.gbemi,
        start: "10:00",
        end: "11:00",
        durationMinutes: 70,
        tasksDone: 5,
        tasksTotal: 5,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00119",
        daysAgo: 24,
        patient: PATIENTS.ngozi,
        carer: CARERS.solomon,
        start: "14:00",
        end: "15:00",
        durationMinutes: 70,
        tasksDone: 6,
        tasksTotal: 6,
        status: "LATE",
    }, // STUB:
    {
        visitId: "VIS-00118",
        daysAgo: 28,
        patient: PATIENTS.ngozi,
        carer: CARERS.gbemi,
        start: "10:00",
        end: "11:00",
        durationMinutes: null,
        tasksDone: 0,
        tasksTotal: 5,
        status: "MISSED",
        missed: {
            supervisor: SUPERVISORS.oke,
            cause: "Patient outpatient hospital visit",
            causeType: "PATIENT",
            covered: true,
        },
    }, // STUB:
    {
        visitId: "VIS-00117",
        daysAgo: 29,
        patient: PATIENTS.chidi,
        carer: CARERS.mercy,
        start: "09:00",
        end: "10:30",
        durationMinutes: 90,
        tasksDone: 8,
        tasksTotal: 8,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00116",
        daysAgo: 45,
        patient: PATIENTS.halima,
        carer: CARERS.nneka,
        start: "16:00",
        end: "17:00",
        durationMinutes: 60,
        tasksDone: 4,
        tasksTotal: 5,
        status: "LATE",
    }, // STUB:
    {
        visitId: "VIS-00115",
        daysAgo: 60,
        patient: PATIENTS.amina,
        carer: CARERS.sarah,
        start: "08:00",
        end: "09:00",
        durationMinutes: 62,
        tasksDone: 6,
        tasksTotal: 6,
        status: "COMPLETED",
    }, // STUB:
    {
        visitId: "VIS-00114",
        daysAgo: 74,
        patient: PATIENTS.musa,
        carer: CARERS.solomon,
        start: "12:00",
        end: "13:00",
        durationMinutes: null,
        tasksDone: 0,
        tasksTotal: 6,
        status: "MISSED",
        missed: {
            supervisor: SUPERVISORS.grace,
            cause: "Transport disruption",
            causeType: "CARER",
            covered: false,
        },
    }, // STUB:
];

function visitsFor(period: ReportPeriod): VisitRow[] {
    const window = windowForPeriod(period);
    return VISIT_SEEDS.map(({ daysAgo: ago, ...seed }) => ({
        ...seed,
        date: daysAgo(ago),
    })).filter(row => inWindow(row.date, window)); // STUB: becomes the report query
}

export type VisitSummaryReport = {
    rows: VisitRow[];
    scheduled: number;
    completed: number;
    /** On time arrivals over completed visits, or null with none completed. */
    onTimeRate: number | null;
    missed: number;
};

export function visitSummaryReport(period: ReportPeriod): VisitSummaryReport {
    const rows = visitsFor(period);
    const completed = rows.filter(r => r.status !== "MISSED");
    const onTime = completed.filter(r => r.status === "COMPLETED");
    return {
        rows,
        scheduled: rows.length,
        completed: completed.length,
        onTimeRate:
            completed.length === 0 ? null : onTime.length / completed.length,
        missed: rows.length - completed.length,
    };
}

export type MissedRow = VisitRow & { missed: NonNullable<VisitRow["missed"]> };

export type MissedVisitsReport = {
    rows: MissedRow[];
    total: number;
    covered: number;
    carerRelated: number;
    patientRelated: number;
};

export function missedVisitsReport(period: ReportPeriod): MissedVisitsReport {
    const rows = visitsFor(period).filter(
        (r): r is MissedRow => r.status === "MISSED" && !!r.missed,
    );
    return {
        rows,
        total: rows.length,
        covered: rows.filter(r => r.missed.covered).length,
        carerRelated: rows.filter(r => r.missed.causeType === "CARER").length,
        patientRelated: rows.filter(r => r.missed.causeType === "PATIENT")
            .length,
    };
}

/* Carer activity and patient outcomes (totals per period) */

/** Counts in the stub are monthly; the other periods scale them. */
const SCALE: Record<ReportPeriod, number> = {
    weekly: 0.25,
    monthly: 1,
    quarterly: 3,
}; // STUB:

const scaled = (value: number, period: ReportPeriod) =>
    Math.round(value * SCALE[period]);

export type CarerActivityRow = {
    carer: ReportCarer;
    supervisor: ReportPerson;
    scheduled: number;
    completed: number;
    missed: number;
    /** On time arrivals over completed visits, 0 to 1. */
    punctuality: number;
    careHours: number;
};

const CARER_SEEDS: Omit<CarerActivityRow, "missed">[] = [
    {
        carer: CARERS.sarah,
        supervisor: SUPERVISORS.emeka,
        scheduled: 12,
        completed: 12,
        punctuality: 1,
        careHours: 18.4,
    }, // STUB:
    {
        carer: CARERS.esther,
        supervisor: SUPERVISORS.tobi,
        scheduled: 8,
        completed: 8,
        punctuality: 1,
        careHours: 12,
    }, // STUB:
    {
        carer: CARERS.sola,
        supervisor: SUPERVISORS.ngoziA,
        scheduled: 8,
        completed: 7,
        punctuality: 0.5,
        careHours: 10,
    }, // STUB:
    {
        carer: CARERS.gbemi,
        supervisor: SUPERVISORS.favour,
        scheduled: 8,
        completed: 6,
        punctuality: 0.7,
        careHours: 6,
    }, // STUB:
    {
        carer: CARERS.solomon,
        supervisor: SUPERVISORS.grace,
        scheduled: 12,
        completed: 10,
        punctuality: 1,
        careHours: 10,
    }, // STUB:
    {
        carer: CARERS.mercy,
        supervisor: SUPERVISORS.obinna,
        scheduled: 16,
        completed: 12,
        punctuality: 1,
        careHours: 4,
    }, // STUB:
];

export type CarerActivityReport = {
    rows: CarerActivityRow[];
    activeCarers: number;
    careHours: number;
    completed: number;
    /** The average punctuality across carers, or null with no carers. */
    punctuality: number | null;
};

export function carerActivityReport(period: ReportPeriod): CarerActivityReport {
    const rows = CARER_SEEDS.map(seed => {
        const scheduled = Math.max(1, scaled(seed.scheduled, period));
        const completed = Math.min(
            scheduled,
            Math.max(0, scaled(seed.completed, period)),
        );
        return {
            ...seed,
            scheduled,
            completed,
            missed: scheduled - completed,
            careHours: Math.round(seed.careHours * SCALE[period] * 10) / 10,
        };
    }); // STUB: becomes the report query
    return {
        rows,
        activeCarers: rows.length,
        careHours:
            Math.round(rows.reduce((sum, r) => sum + r.careHours, 0) * 10) / 10,
        completed: rows.reduce((sum, r) => sum + r.completed, 0),
        punctuality:
            rows.length === 0
                ? null
                : rows.reduce((sum, r) => sum + r.punctuality, 0) / rows.length,
    };
}

export type OutcomeStatus = "IMPROVING" | "STABLE" | "NEEDS_REVIEW";

export type PatientOutcomeRow = {
    patient: ReportPatient;
    supervisor: ReportPerson;
    visits: number;
    /** Care plan goals met, 0 to 1. */
    goalsMet: number;
    /** Activities of daily living completed, 0 to 1. */
    adlCompletion: number;
    escalations: number;
    status: OutcomeStatus;
};

const OUTCOME_SEEDS: PatientOutcomeRow[] = [
    {
        patient: PATIENTS.amina,
        supervisor: SUPERVISORS.emeka,
        visits: 12,
        goalsMet: 0.94,
        adlCompletion: 0.98,
        escalations: 0,
        status: "IMPROVING",
    }, // STUB:
    {
        patient: PATIENTS.oluwole,
        supervisor: SUPERVISORS.tobi,
        visits: 4,
        goalsMet: 0.82,
        adlCompletion: 0.88,
        escalations: 1,
        status: "STABLE",
    }, // STUB:
    {
        patient: PATIENTS.grace,
        supervisor: SUPERVISORS.ngoziA,
        visits: 8,
        goalsMet: 0.96,
        adlCompletion: 0.95,
        escalations: 0,
        status: "IMPROVING",
    }, // STUB:
    {
        patient: PATIENTS.musa,
        supervisor: SUPERVISORS.favour,
        visits: 4,
        goalsMet: 0.76,
        adlCompletion: 0.84,
        escalations: 1,
        status: "STABLE",
    }, // STUB:
    {
        patient: PATIENTS.ngozi,
        supervisor: SUPERVISORS.grace,
        visits: 12,
        goalsMet: 0.89,
        adlCompletion: 0.92,
        escalations: 0,
        status: "IMPROVING",
    }, // STUB:
    {
        patient: PATIENTS.chidi,
        supervisor: SUPERVISORS.obinna,
        visits: 16,
        goalsMet: 0.7,
        adlCompletion: 0.8,
        escalations: 1,
        status: "NEEDS_REVIEW",
    }, // STUB:
];

export type PatientOutcomesReport = {
    rows: PatientOutcomeRow[];
    patients: number;
    goalsMet: number | null;
    adlCompletion: number | null;
    flagged: number;
};

const mean = (values: readonly number[]) =>
    values.length === 0
        ? null
        : values.reduce((sum, v) => sum + v, 0) / values.length;

export function patientOutcomesReport(
    period: ReportPeriod,
): PatientOutcomesReport {
    const rows = OUTCOME_SEEDS.map(seed => ({
        ...seed,
        visits: Math.max(1, scaled(seed.visits, period)),
        // A week keeps the month's escalations: there are too few to scale down.
        escalations:
            period === "quarterly" ? seed.escalations * 3 : seed.escalations,
    })); // STUB: becomes the report query
    return {
        rows,
        patients: rows.length,
        goalsMet: mean(rows.map(r => r.goalsMet)),
        adlCompletion: mean(rows.map(r => r.adlCompletion)),
        flagged: rows.filter(r => r.status === "NEEDS_REVIEW").length,
    };
}

/* Incident summary */

export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type InvestigationStatus = "OPEN" | "UNDER_REVIEW" | "CLOSED";

export type IncidentRow = {
    incidentId: string;
    date: string;
    patient: ReportPatient;
    category: string;
    severity: IncidentSeverity;
    carer: ReportCarer;
    supervisor: ReportPerson;
    investigation: InvestigationStatus;
};

const INCIDENT_SEEDS: (Omit<IncidentRow, "date"> & { daysAgo: number })[] = [
    {
        incidentId: "INC-209",
        daysAgo: 17,
        patient: PATIENTS.grace,
        category: "Medication timing variance",
        severity: "HIGH",
        carer: CARERS.sola,
        supervisor: SUPERVISORS.ngoziN,
        investigation: "CLOSED",
    }, // STUB:
    {
        incidentId: "INC-208",
        daysAgo: 24,
        patient: PATIENTS.ngozi,
        category: "Minor fall, no injury",
        severity: "LOW",
        carer: CARERS.gbemi,
        supervisor: SUPERVISORS.oke,
        investigation: "UNDER_REVIEW",
    }, // STUB:
    {
        incidentId: "INC-207",
        daysAgo: 26,
        patient: PATIENTS.amina,
        category: "Skin integrity concern",
        severity: "MEDIUM",
        carer: CARERS.sarah,
        supervisor: SUPERVISORS.emeka,
        investigation: "CLOSED",
    }, // STUB:
    {
        incidentId: "INC-206",
        daysAgo: 29,
        patient: PATIENTS.oluwole,
        category: "Missed fluid intake log",
        severity: "LOW",
        carer: CARERS.esther,
        supervisor: SUPERVISORS.tobi,
        investigation: "CLOSED",
    }, // STUB:
    {
        incidentId: "INC-205",
        daysAgo: 52,
        patient: PATIENTS.halima,
        category: "Equipment fault",
        severity: "MEDIUM",
        carer: CARERS.nneka,
        supervisor: SUPERVISORS.grace,
        investigation: "CLOSED",
    }, // STUB:
];

export type IncidentSummaryReport = {
    rows: IncidentRow[];
    total: number;
    severe: number;
    open: number;
    closed: number;
};

export function incidentSummaryReport(
    period: ReportPeriod,
): IncidentSummaryReport {
    const window = windowForPeriod(period);
    const rows = INCIDENT_SEEDS.map(({ daysAgo: ago, ...seed }) => ({
        ...seed,
        date: daysAgo(ago),
    })).filter(row => inWindow(row.date, window)); // STUB: becomes the report query
    return {
        rows,
        total: rows.length,
        severe: rows.filter(
            r => r.severity === "HIGH" || r.severity === "CRITICAL",
        ).length,
        open: rows.filter(r => r.investigation !== "CLOSED").length,
        closed: rows.filter(r => r.investigation === "CLOSED").length,
    };
}
