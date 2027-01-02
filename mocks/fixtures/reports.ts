import {
    daysAgo,
    daysIn,
    inWindow,
    lengthOf,
    type DateWindow,
} from "@/features/reports/lib/period";
import type { CareRow, CareSummary } from "@/features/reports/lib/careFields";
import type { CareReport, RatedVisit } from "@/features/reports/types";

/*
 * The mock `reports` data (spec 0014). Ratings come from a seeded source and
 * the care rows from short lists dated back from today, so each period has its
 * own. Every value is a `STUB:`.
 */

const uuid = (kind: number, n: number) =>
    `0000000${kind}-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const mockRatedCarerId = (n: number) => uuid(3, 900 + n);

/** How each carer tends to be rated: a base and the spread around it. */
export const RATED_CARERS = [
    { n: 1, name: "Sarah Eze", type: "Senior Carer", base: 4.7, spread: 0.6 },
    // No visits yet.
    { n: 2, name: "Esther Taiwo", type: "Nurse", base: 0, spread: 0 },
    { n: 3, name: "Sola Akinwale", type: "Senior Carer", base: 4, spread: 1.4 },
    { n: 4, name: "Gbemi Olatunde", type: "Carer", base: 3, spread: 1.8 },
    { n: 5, name: "Nneka Obiora", type: "Carer", base: 3.3, spread: 1.6 },
    { n: 6, name: "Solomon Adeyinka", type: null, base: 4.3, spread: 1 },
    {
        n: 7,
        name: "Mercy Asuquo",
        type: "Senior Carer",
        base: 4.5,
        spread: 0.8,
    },
]; // STUB:
const PATIENTS = [
    "Amina Okafor",
    "Oluwole Adeyemi",
    "Grace Nwosu",
    "Musa Bello",
];

/** How far back there are ratings. An older range is empty. */
const HISTORY_DAYS = 180;

/** A small seeded random source, so a day always gets the same visits. */
function seeded(seed: number) {
    let state = seed % 2147483647;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}

/** A visit the patient was asked to rate. `rating` is null when skipped. */
export type MockRating = Omit<RatedVisit, "rating"> & {
    day: string;
    carerId: string;
    rating: number | null;
};

function ratingsOn(day: string): MockRating[] {
    const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
    const random = seeded(n * 7919 + 13);
    const carers = RATED_CARERS.filter(({ base }) => base > 0);
    return Array.from({ length: 1 + Math.floor(random() * 3) }, (_, i) => {
        const carer = carers[Math.floor(random() * carers.length)];
        const skipped = random() < 0.2;
        const raw = carer.base + (random() - 0.5) * 2 * carer.spread;
        const rating = Math.min(5, Math.max(1, Math.round(raw)));
        const id = (n % 90000) * 4 + i;
        return {
            day,
            carerId: mockRatedCarerId(carer.n),
            carerName: carer.name,
            visitId: uuid(8, id),
            visitRef: `VIS-${id}`,
            patientName: PATIENTS[id % PATIENTS.length],
            scheduledStart: `${day}T0${8 + (i % 2)}:00:00+01:00`,
            ratedAt: `${day}T15:00:00+01:00`,
            rating: skipped ? null : rating,
            feedback: rating < 3 ? "The carer arrived late." : null,
        };
    });
}

export const ratingsIn = (window: DateWindow) =>
    daysIn(window)
        .filter(day => day > daysAgo(HISTORY_DAYS) && day <= daysAgo(0))
        .flatMap(ratingsOn);

/* Operational & care */

const at = (ago: number, time: string) => `${daysAgo(ago)}T${time}:00+01:00`;

const visit = (
    ref: number,
    ago: number,
    patientName: string,
    carerName: string,
    actualMinutes: number | null,
    [tasksCompleted, tasksTotal]: [number, number],
    status: string,
): CareRow<"visits"> => ({
    visitRef: `VIS-00${ref}`,
    patientName,
    patientCode: `PC-000${ref}`,
    carerName,
    scheduledStart: at(ago, "08:00"),
    scheduledEnd: at(ago, "09:00"),
    actualMinutes,
    tasksCompleted,
    tasksTotal,
    status,
});
const visits = () => [
    visit(124, 1, "Amina Okafor", "Sarah Eze", 65, [6, 6], "COMPLETED"),
    visit(123, 3, "Oluwole Adeyemi", "Esther Taiwo", 60, [5, 6], "COMPLETED"),
    visit(122, 17, "Grace Nwosu", "Sola Akinwale", null, [0, 4], "MISSED"),
    visit(121, 20, "Musa Bello", "Gbemi Olatunde", 55, [7, 7], "COMPLETED"),
    visit(120, 24, "Ngozi Eze", "Gbemi Olatunde", 70, [5, 5], "COMPLETED"),
    visit(119, 24, "Ngozi Eze", "Solomon Adeyinka", 70, [6, 6], "LATE"),
    visit(118, 28, "Ngozi Eze", "Gbemi Olatunde", null, [0, 5], "MISSED"),
    visit(117, 29, "Chidi Obi", "Mercy Asuquo", 90, [8, 8], "COMPLETED"),
    visit(116, 45, "Halima Sani", "Nneka Obiora", 60, [4, 5], "LATE"),
    visit(115, 60, "Amina Okafor", "Sarah Eze", 62, [6, 6], "COMPLETED"),
    visit(114, 74, "Musa Bello", "Solomon Adeyinka", null, [0, 6], "MISSED"),
]; // STUB:

/** Why each missed visit was missed, by its reference. */
const MISSED: Record<string, { reason: string; byPatient?: true }> = {
    "VIS-00122": { reason: "Carer sudden illness" },
    "VIS-00118": { reason: "Patient at a hospital visit", byPatient: true },
    "VIS-00114": { reason: "Transport disruption" },
}; // STUB:

const incident = (
    ref: number,
    ago: number,
    patientName: string,
    category: string,
    severity: string,
    carerName: string,
    status: string,
): CareRow<"incidents"> => ({
    reference: `INC-${ref}`,
    occurredAt: at(ago, "10:00"),
    patientName,
    patientCode: `PC-000${ref}`,
    category,
    severity,
    carerName,
    supervisorName: "Emeka Okafor",
    status,
});
const incidents = () => [
    incident(
        209,
        17,
        "Grace Nwosu",
        "MEDICATION_ERROR",
        "HIGH",
        "Sola Akinwale",
        "RESOLVED",
    ),
    incident(
        208,
        24,
        "Ngozi Eze",
        "FALL",
        "LOW",
        "Gbemi Olatunde",
        "UNDER_REVIEW",
    ),
    incident(
        207,
        26,
        "Amina Okafor",
        "Skin integrity concern",
        "MEDIUM",
        "Sarah Eze",
        "RESOLVED",
    ),
    incident(
        205,
        52,
        "Halima Sani",
        "EQUIPMENT_FAULT",
        "MEDIUM",
        "Nneka Obiora",
        "RESOLVED",
    ),
]; // STUB:

const sum = (values: (number | null)[]) =>
    values.reduce<number>((total, value) => total + (value ?? 0), 0);
const mean = (values: (number | null)[]) =>
    values.length === 0 ? null : sum(values) / values.length;

type MockReport<R extends CareReport> = {
    rows: CareRow<R>[];
    summary: CareSummary<R>;
};

/** Every report for a period. Totals are made from the rows, so they agree. */
export const careReports: {
    [R in CareReport]: (window: DateWindow) => MockReport<R>;
} = {
    visits(window) {
        const rows = visits().filter(row =>
            inWindow(row.scheduledStart!.slice(0, 10), window),
        );
        const done = rows.filter(row => row.status !== "MISSED");
        const onTime = done.filter(row => row.status === "COMPLETED");
        return {
            rows,
            summary: {
                scheduled: rows.length,
                completed: done.length,
                onTimePercent: done.length
                    ? (onTime.length / done.length) * 100
                    : null,
                missed: rows.length - done.length,
            },
        };
    },
    carers(window) {
        const months = lengthOf(window) / 30;
        const rows = [
            {
                carerName: "Sarah Eze",
                on: 12,
                done: 12,
                percent: 100,
                per: 18.4,
            },
            {
                carerName: "Esther Taiwo",
                on: 8,
                done: 8,
                percent: 100,
                per: 12,
            },
            {
                carerName: "Sola Akinwale",
                on: 8,
                done: 7,
                percent: 50,
                per: 10,
            },
            {
                carerName: "Gbemi Olatunde",
                on: 8,
                done: 6,
                percent: 70,
                per: 6,
            },
            {
                carerName: "Solomon Adeyinka",
                on: 12,
                done: 10,
                percent: 100,
                per: 10,
            },
            {
                carerName: "Mercy Asuquo",
                on: 16,
                done: 12,
                percent: 100,
                per: 4,
            },
        ].map(({ carerName, on, done, percent, per }, index) => {
            const scheduled = Math.ceil(on * months);
            const completed = Math.min(scheduled, Math.ceil(done * months));
            return {
                carerName,
                carerCode: `CR-0${index + 1}`,
                staffTypeName: "Senior Carer",
                supervisorName: "Emeka Okafor",
                scheduled,
                completed,
                missed: scheduled - completed,
                punctualityPercent: percent,
                careHours: per * months,
            };
        }); // STUB:
        return {
            rows,
            summary: {
                activeCarers: rows.length,
                careHours: sum(rows.map(row => row.careHours)),
                completedVisits: sum(rows.map(row => row.completed)),
                punctualityPercent: mean(
                    rows.map(row => row.punctualityPercent),
                ),
            },
        };
    },
    outcomes(window) {
        const months = lengthOf(window) / 30;
        const rows = [
            {
                patientName: "Amina Okafor",
                goals: 94,
                adl: 98,
                status: "IMPROVING",
            },
            {
                patientName: "Oluwole Adeyemi",
                goals: 82,
                adl: 88,
                status: "STABLE",
            },
            {
                patientName: "Chidi Obi",
                goals: 70,
                adl: 80,
                status: "NEEDS_REVIEW",
            },
        ].map(({ patientName, goals, adl, status }, index) => ({
            patientName,
            patientCode: `PC-00012${index}`,
            planName: "Complex Care",
            supervisorName: "Tobi Adewale",
            visits: Math.ceil(8 * months),
            goalsMetPercent: goals,
            adlCompletionPercent: adl,
            escalations: index,
            status,
        })); // STUB:
        return {
            rows,
            summary: {
                patients: rows.length,
                goalsMetPercent: mean(rows.map(row => row.goalsMetPercent)),
                adlCompletionPercent: mean(
                    rows.map(row => row.adlCompletionPercent),
                ),
                flagged: rows.filter(row => row.status === "NEEDS_REVIEW")
                    .length,
            },
        };
    },
    "missed-visits"(window) {
        const rows = careReports
            .visits(window)
            .rows.filter(row => row.status === "MISSED")
            .map(row => ({
                visitRef: row.visitRef,
                patientName: row.patientName,
                patientCode: row.patientCode,
                carerName: row.carerName,
                supervisorName: "Ngozi Adichie",
                scheduledStart: row.scheduledStart,
                scheduledMinutes: 60,
                reason: MISSED[row.visitRef!].reason,
                status: row.status,
            }));
        const byPatient = rows.filter(
            row => MISSED[row.visitRef!].byPatient,
        ).length;
        return {
            rows,
            summary: {
                total: rows.length,
                covered: Math.min(rows.length, 2),
                carerRelated: rows.length - byPatient,
                patientRelated: byPatient,
            },
        };
    },
    incidents(window) {
        const rows = incidents().filter(row =>
            inWindow(row.occurredAt!.slice(0, 10), window),
        );
        const closed = rows.filter(row => row.status === "RESOLVED").length;
        return {
            rows,
            summary: {
                total: rows.length,
                highSeverity: rows.filter(row =>
                    /^(HIGH|CRITICAL)$/.test(row.severity!),
                ).length,
                open: rows.length - closed,
                closed,
            },
        };
    },
};
