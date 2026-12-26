/*
 * Placeholder NEWS2 early warning scores, one record per active patient. No
 * endpoint serves these yet, so every value is a stub (spec 0011).
 */

import {
    CLINICAL_PATIENTS,
    type ClinicalPatient,
} from "@/features/clinical/stubs/people";

export type EwsAlertStatus = "WITHIN" | "BREACH" | "DATA_GAP";

export type EwsComponent = { parameter: string; value: string; points: number };

export type EwsReading = { at: string; score: number; submittedBy: string };

export type EwsRecord = {
    patient: ClinicalPatient;
    alertStatus: EwsAlertStatus;
    /** The latest NEWS2 total, or null when there is no recent reading. */
    latestScore: number | null;
    /** The last three totals, oldest first. Empty with no recent reading. */
    trend: number[];
    lastReadingAt: string;
    visitRef: string;
    /** Newest first. */
    history: EwsReading[];
    components: EwsComponent[];
};

/** ASSUMED: a patient with no reading for this long shows as a data gap. */
export const EWS_GAP_HOURS = 24;

/** ASSUMED: a NEWS2 total at or above this is a threshold breach. */
export const EWS_BREACH_SCORE = 5;

/** The time the stub list is read at, so "5m ago" stays stable. */
export const EWS_NOW = "2026-12-08T09:45:00+01:00"; // STUB: becomes Date.now()

/** Builds the seven NEWS2 parameters adding up to `total`. */
function componentsFor(total: number): EwsComponent[] {
    const respiratory = Math.min(total, 3);
    const oxygen = Math.min(Math.max(total - respiratory, 0), 3);
    const pulse = Math.max(total - respiratory - oxygen, 0);
    return [
        {
            parameter: "Respiratory rate",
            value: respiratory >= 2 ? "24 breaths/min" : "16 breaths/min",
            points: respiratory,
        }, // STUB:
        {
            parameter: "Oxygen saturation",
            value: oxygen > 0 ? "94%" : "97%",
            points: oxygen,
        }, // STUB:
        {
            parameter: "Supplemental oxygen",
            value: "No · room air",
            points: 0,
        }, // STUB:
        {
            parameter: "Systolic blood pressure",
            value: "128 mmHg",
            points: 0,
        }, // STUB:
        {
            parameter: "Pulse",
            value: pulse > 0 ? "113 beats/min" : "78 beats/min",
            points: pulse,
        }, // STUB:
        { parameter: "Temperature", value: "37.1 °C", points: 0 }, // STUB:
        { parameter: "Consciousness", value: "Alert", points: 0 }, // STUB:
    ];
}

type Seed = [
    patient: number,
    trend: number[],
    lastReadingAt: string,
    visitRef: string,
];

const SEEDS: Seed[] = [
    [0, [3, 5, 7], "2026-12-08T09:40:00+01:00", "VST-002841"], // STUB:
    [1, [2, 4, 5], "2026-12-08T09:25:00+01:00", "VST-002836"], // STUB:
    [2, [4, 3, 3], "2026-12-08T09:15:00+01:00", "VST-002821"], // STUB:
    [3, [3, 2, 2], "2026-12-08T08:50:00+01:00", "VST-002818"], // STUB:
    [4, [1, 1, 0], "2026-12-08T08:30:00+01:00", "VST-002810"], // STUB:
    [5, [], "2026-12-07T07:10:00+01:00", "VST-002804"], // STUB:
    [6, [2, 1, 1], "2026-12-08T07:55:00+01:00", "VST-002799"], // STUB:
    [7, [], "2026-12-06T18:20:00+01:00", "VST-002790"], // STUB:
];

const HOUR = 3_600_000;

function historyFor(trend: number[], last: string): EwsReading[] {
    const start = new Date(last).getTime();
    const scores = trend.length ? [...trend].reverse() : [2, 1];
    const offset = trend.length ? 0 : 1; // a gap's last reading is older
    return [...scores, 1, 1].map((score, i) => ({
        at: new Date(start - (i + offset) * 14 * HOUR).toISOString(),
        score,
        submittedBy: "Grace Okonkwo",
    })); // STUB:
}

export const EWS_STUB: EwsRecord[] = SEEDS.map(
    ([patient, trend, lastReadingAt, visitRef]) => {
        const latest = trend.at(-1) ?? null;
        const alertStatus: EwsAlertStatus =
            latest === null
                ? "DATA_GAP"
                : latest >= EWS_BREACH_SCORE
                  ? "BREACH"
                  : "WITHIN";
        return {
            patient: CLINICAL_PATIENTS[patient],
            alertStatus,
            latestScore: latest,
            trend,
            lastReadingAt,
            visitRef,
            history: historyFor(trend, lastReadingAt),
            components: componentsFor(latest ?? 0),
        };
    },
);

export const findEwsRecord = (patientId: string) =>
    EWS_STUB.find(r => r.patient.id === patientId);
