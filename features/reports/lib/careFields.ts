import type { CareReport } from "@/features/reports/types";

/*
 * What each Operational & care report sends (spec 0014). The API docs type
 * these answers as a bare `object`, so every field name below is ASSUMED: from
 * how the same backend names the same things on its typed endpoints
 * (`visitRef`, `patientCode`, `actualMinutes`, `staffTypeName` and so on).
 *
 * To correct one, change its key here and the screens follow. A field the
 * server did not send is never shown as 0: it becomes null, and its label goes
 * in `absent`, which the page shows.
 */

type Kind = "text" | "number";
type Field<K extends Kind = Kind> = { kind: K; label: string };
type Fields = Record<string, Field>;
type Values<F extends Fields> = {
    [Key in keyof F]:
        (F[Key]["kind"] extends "number" ? number : string) | null;
};

const text = (label: string): Field<"text"> => ({ kind: "text", label });
const number = (label: string): Field<"number"> => ({ kind: "number", label });

/** ASSUMED: names; a `Percent` runs from 0 to 100, as in Finance. */
export const SUMMARY_FIELDS = {
    visits: {
        scheduled: number("Total scheduled visits"),
        completed: number("Completed visits"),
        onTimePercent: number("On-time arrival rate"),
        missed: number("Missed visits"),
    },
    carers: {
        activeCarers: number("Active carers deployed"),
        careHours: number("Total care hours delivered"),
        completedVisits: number("Visits completed by staff"),
        punctualityPercent: number("Average carer punctuality"),
    },
    outcomes: {
        patients: number("Patients monitored"),
        goalsMetPercent: number("Avg care plan goals met"),
        adlCompletionPercent: number("Avg ADL completion rate"),
        flagged: number("Plans flagged for review"),
    },
    "missed-visits": {
        total: number("Total missed visits"),
        covered: number("Rescheduled / Relief covered"),
        carerRelated: number("Carer-Related absence"),
        patientRelated: number("Patient / Hospitalization"),
    },
    incidents: {
        total: number("Total logged incidents"),
        highSeverity: number("High / Critical severity"),
        open: number("Open / Under review"),
        closed: number("Closed & Resolved"),
    },
} as const satisfies Record<CareReport, Fields>;

/** ASSUMED: names, as above. */
export const ROW_FIELDS = {
    visits: {
        visitRef: text("Visit ID"),
        patientName: text("Patient"),
        patientCode: text("Patient code"),
        carerName: text("Carer"),
        scheduledStart: text("Scheduled start"),
        scheduledEnd: text("Scheduled end"),
        actualMinutes: number("Duration"),
        tasksCompleted: number("Tasks completed"),
        tasksTotal: number("Tasks total"),
        status: text("Status"),
    },
    carers: {
        carerName: text("Carer"),
        carerCode: text("Carer code"),
        staffTypeName: text("Staff type"),
        supervisorName: text("Supervisor"),
        scheduled: number("Scheduled"),
        completed: number("Completed"),
        missed: number("Missed"),
        punctualityPercent: number("Punctuality %"),
        careHours: number("Total care hours"),
    },
    outcomes: {
        patientName: text("Patient"),
        patientCode: text("Patient code"),
        planName: text("Care plan"),
        supervisorName: text("Supervisor"),
        visits: number("Visits received"),
        goalsMetPercent: number("Care plan goals met"),
        adlCompletionPercent: number("ADL completion"),
        escalations: number("Escalations"),
        status: text("Outcome status"),
    },
    "missed-visits": {
        visitRef: text("Visit ID"),
        patientName: text("Patient"),
        patientCode: text("Patient code"),
        carerName: text("Carer"),
        supervisorName: text("Supervisor"),
        scheduledStart: text("Scheduled start"),
        scheduledMinutes: number("Scheduled duration"),
        reason: text("Missed root cause"),
        status: text("Status"),
    },
    incidents: {
        reference: text("Incident ID"),
        occurredAt: text("Incident date"),
        patientName: text("Patient"),
        patientCode: text("Patient code"),
        category: text("Category"),
        severity: text("Severity"),
        carerName: text("Carer"),
        supervisorName: text("Supervisor"),
        status: text("Investigation"),
    },
} as const satisfies Record<CareReport, Fields>;

export type CareSummary<R extends CareReport> = Values<
    (typeof SUMMARY_FIELDS)[R]
>;
export type CareRow<R extends CareReport> = Values<(typeof ROW_FIELDS)[R]>;

type Read<Value> = {
    value: Value;
    /** The labels of the fields the server did not send. */
    absent: string[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** Sent, even as null. A value of the wrong kind counts as not sent. */
const wasSent = (record: Record<string, unknown>, key: string, kind: Kind) =>
    key in record &&
    (record[key] === null ||
        typeof record[key] === (kind === "text" ? "string" : "number"));

function readAll(
    name: string,
    fields: Fields,
    records: readonly unknown[],
): Read<Record<string, string | number | null>[]> {
    const sent = records.map(record => (isRecord(record) ? record : {}));
    const keys = Object.keys(fields);
    // The docs allow a null field to be left out, so one row that has it is enough.
    const absent =
        sent.length === 0
            ? []
            : keys.filter(
                  key =>
                      !sent.some(record =>
                          wasSent(record, key, fields[key].kind),
                      ),
              );
    if (absent.length > 0 && process.env.NODE_ENV === "development") {
        // Field names only: the values can be about a patient.
        console.warn(
            `[reports] ${name}: expected ${absent.join(", ")}. The server sent: ${[...new Set(sent.flatMap(record => Object.keys(record)))].join(", ") || "nothing"}. Correct the names in features/reports/lib/careFields.ts.`,
        );
    }
    return {
        value: sent.map(record =>
            Object.fromEntries(
                keys.map(key => [
                    key,
                    wasSent(record, key, fields[key].kind)
                        ? (record[key] as string | number | null)
                        : null,
                ]),
            ),
        ),
        absent: absent.map(key => fields[key].label),
    };
}

export function readSummary<R extends CareReport>(
    report: R,
    answer: unknown,
): Read<CareSummary<R>> {
    const { value, absent } = readAll(
        `${report} summary`,
        SUMMARY_FIELDS[report],
        [answer],
    );
    return { value: value[0] as CareSummary<R>, absent };
}

export function readRows<R extends CareReport>(
    report: R,
    items: readonly unknown[],
): Read<CareRow<R>[]> {
    const { value, absent } = readAll(
        `${report} rows`,
        ROW_FIELDS[report],
        items,
    );
    return { value: value as CareRow<R>[], absent };
}
