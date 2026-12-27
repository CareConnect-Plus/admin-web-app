/*
 * Placeholder visits for Visits Management, Visit detail and the Live Visit
 * Map. No endpoint serves these yet, so every value is a stub (spec 0017).
 * Replace with typed calls in `features/visits/api/` once the backend lands.
 */

import {
    CARERS,
    CLINICAL_PATIENTS,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/clinical/stubs/people";

export type VisitStatus =
    "UPCOMING" | "ACTIVE" | "COMPLETED" | "MISSED" | "CANCELED" | "OVERDUE";

export type EmarState = "COMPLETED" | "PENDING" | "NOT_STARTED";

export type Coordinates = { latitude: number; longitude: number };

export const VISIT_AREAS = {
    ALLEN: "Allen",
    GRA: "GRA",
    OBA_AKRAN: "Oba Akran",
    OPEBI: "Opebi",
    OREGUN: "Oregun",
} as const;

export type VisitArea = keyof typeof VISIT_AREAS;
export const VISIT_AREA_KEYS = Object.keys(VISIT_AREAS) as VisitArea[];

/** What the live map knows about a visit in progress. */
export type LiveState = {
    area: VisitArea;
    address: string;
    /** The carer's GPS position, or the patient's address with no GPS. */
    position: Coordinates;
    gps: "LIVE" | "UNAVAILABLE";
    liveness: { verified: boolean; checkedAt: string };
};

export type Visit = {
    ref: string;
    patient: ClinicalPatient;
    carer: ClinicalPerson;
    service: string;
    status: VisitStatus;
    scheduledStart: string;
    scheduledEnd: string;
    /** Check in and check out; null until each happens. */
    actualStart: string | null;
    actualEnd: string | null;
    checkInGps: Coordinates | null;
    checkOutGps: Coordinates | null;
    emar: EmarState;
    biometricsRecorded: boolean;
    incidentFlagged: boolean;
    patientPinCaptured: boolean;
    note: string | null;
    rating: { score: number; feedback: string | null } | null;
};

export type LiveVisit = Visit & { actualStart: string; live: LiveState };

/** STUB: "now" for the stub visits, so the map opens as the Figma draws it. */
export const VISITS_NOW = "2026-12-08T10:32:00+01:00";

const at = (day: string, time: string) => `${day}T${time}:00+01:00`;

const DANIEL: ClinicalPerson = {
    name: "Daniel Obi",
    role: "Carer",
    avatarUrl: "/stub/avatars/carer-5.jpg",
}; // STUB:
const MARY: ClinicalPerson = {
    name: "Mary Adekunle",
    role: "Carer",
    avatarUrl: "/stub/avatars/carer-6.jpg",
}; // STUB:
const JOSEPH: ClinicalPatient = {
    id: "pc-120",
    name: "Joseph Bello",
    code: "PC-000120",
}; // STUB:

const [SARAH, ESTHER, SOLA, GBEMI] = CARERS;
const [AMINA, OLUWOLE, GRACE, MUSA, NGOZI, ADEROMOYE] = CLINICAL_PATIENTS;

const HOME: Coordinates = { latitude: 6.52441, longitude: 3.37921 }; // STUB:

type Seed = {
    ref: string;
    patient: ClinicalPatient;
    carer: ClinicalPerson;
    day: string;
    /** Scheduled start and end, HH:mm. */
    slot: [string, string];
    /** Check in and check out, HH:mm. */
    actual?: [string, string | null];
    status: VisitStatus;
    service?: string;
    rating?: Visit["rating"];
    incident?: boolean;
    live?: LiveState;
};

function toVisit(seed: Seed): Visit {
    const [start, end] = seed.actual ?? [null, null];
    const done = seed.status === "COMPLETED";
    const gps = seed.live
        ? seed.live.gps === "LIVE"
            ? seed.live.position
            : null
        : HOME;
    return {
        ref: seed.ref,
        patient: seed.patient,
        carer: seed.carer,
        service: seed.service ?? "Personal care", // STUB:
        status: seed.status,
        scheduledStart: at(seed.day, seed.slot[0]),
        scheduledEnd: at(seed.day, seed.slot[1]),
        actualStart: start && at(seed.day, start),
        actualEnd: end && at(seed.day, end),
        checkInGps: start ? gps : null,
        checkOutGps: end ? gps : null,
        emar: done
            ? "COMPLETED"
            : seed.status === "ACTIVE" || seed.status === "OVERDUE"
              ? "PENDING"
              : "NOT_STARTED", // STUB:
        biometricsRecorded: done, // STUB:
        incidentFlagged: seed.incident ?? false,
        patientPinCaptured: done, // STUB:
        note: done
            ? "Assisted with morning hygiene and mobility. Medication administered as prescribed; readings recorded. Patient left comfortable with family present."
            : null, // STUB:
        rating: seed.rating ?? null,
    };
}

const TODAY = "2026-12-08"; // STUB:
const verified = (time: string) => ({
    verified: true,
    checkedAt: at(TODAY, time),
}); // STUB:

const LIVE_SEEDS: (Seed & {
    actual: [string, string | null];
    live: LiveState;
})[] = [
    {
        ref: "VIS-00163",
        patient: OLUWOLE,
        carer: ESTHER,
        day: TODAY,
        slot: ["08:30", "10:15"],
        actual: ["08:34", "10:20"],
        status: "ACTIVE",
        live: {
            area: "OBA_AKRAN",
            address: "11 Oba Akran Avenue, Ikeja, Lagos",
            position: { latitude: 6.605, longitude: 3.3423 },
            gps: "LIVE",
            liveness: verified("10:18"),
        },
    }, // STUB:
    {
        ref: "VIS-00162",
        patient: GRACE,
        carer: SOLA,
        day: TODAY,
        slot: ["09:45", "10:45"],
        actual: ["09:47", null],
        status: "ACTIVE",
        live: {
            area: "OREGUN",
            address: "8 Kudirat Abiola Way, Oregun, Lagos",
            position: { latitude: 6.606, longitude: 3.3602 },
            gps: "LIVE",
            liveness: verified("10:27"),
        },
    }, // STUB:
    {
        ref: "VIS-00161",
        patient: AMINA,
        carer: SARAH,
        day: TODAY,
        slot: ["10:00", "11:00"],
        actual: ["10:00", null],
        status: "ACTIVE",
        live: {
            area: "ALLEN",
            address: "24 Allen Avenue, Ikeja, Lagos",
            position: { latitude: 6.601, longitude: 3.353 },
            gps: "LIVE",
            liveness: { verified: false, checkedAt: at(TODAY, "10:29") },
        },
    }, // STUB:
    {
        ref: "VIS-00160",
        patient: MUSA,
        carer: GBEMI,
        day: TODAY,
        slot: ["09:00", "10:00"],
        actual: ["09:06", "10:12"],
        status: "ACTIVE",
        live: {
            area: "GRA",
            address: "5 Isaac John Street, Ikeja GRA, Lagos",
            position: { latitude: 6.5959, longitude: 3.3415 },
            gps: "UNAVAILABLE",
            liveness: verified("10:10"),
        },
    }, // STUB:
    {
        ref: "VIS-00159",
        patient: NGOZI,
        carer: DANIEL,
        day: TODAY,
        slot: ["10:00", "11:30"],
        actual: ["10:05", null],
        status: "ACTIVE",
        live: {
            area: "OPEBI",
            address: "40 Opebi Road, Ikeja, Lagos",
            position: { latitude: 6.5928, longitude: 3.3528 },
            gps: "LIVE",
            liveness: verified("10:29"),
        },
    }, // STUB:
    {
        ref: "VIS-00158",
        patient: JOSEPH,
        carer: MARY,
        day: TODAY,
        slot: ["09:45", "11:00"],
        actual: ["09:50", null],
        status: "ACTIVE",
        live: {
            area: "OPEBI",
            address: "17 Adebola Street, Opebi, Lagos",
            position: { latitude: 6.5969, longitude: 3.365 },
            gps: "LIVE",
            liveness: verified("10:25"),
        },
    }, // STUB:
];

const HAPPY =
    "The carer was professional, kind and attentive throughout the visit. They arrived on time, followed my care routine and made me feel comfortable. I'm very happy with the support provided."; // STUB:

// prettier-ignore
const OTHER_SEEDS: Seed[] = [
    { ref: "VIS-00167", patient: AMINA, carer: SARAH, day: "2026-12-10", slot: ["08:00", "09:00"], status: "UPCOMING" }, // STUB:
    { ref: "VIS-00166", patient: GRACE, carer: SOLA, day: "2026-12-09", slot: ["10:00", "11:00"], status: "UPCOMING" }, // STUB:
    { ref: "VIS-00165", patient: OLUWOLE, carer: ESTHER, day: "2026-12-09", slot: ["08:00", "09:00"], status: "UPCOMING" }, // STUB:
    { ref: "VIS-00164", patient: ADEROMOYE, carer: GBEMI, day: TODAY, slot: ["14:00", "15:00"], status: "UPCOMING" }, // STUB:
    { ref: "VIS-00157", patient: ADEROMOYE, carer: CARERS[4], day: TODAY, slot: ["09:30", "10:30"], status: "OVERDUE" }, // STUB:
    { ref: "VIS-00156", patient: AMINA, carer: SARAH, day: "2026-11-29", slot: ["09:00", "10:00"], actual: ["09:03", "10:03"], status: "COMPLETED", rating: { score: 4, feedback: HAPPY } }, // STUB:
    { ref: "VIS-00155", patient: AMINA, carer: SARAH, day: "2026-11-27", slot: ["08:00", "09:00"], actual: ["08:00", "09:05"], status: "COMPLETED" }, // STUB:
    { ref: "VIS-00154", patient: OLUWOLE, carer: ESTHER, day: "2026-11-25", slot: ["10:00", "11:00"], actual: ["10:01", "11:01"], status: "COMPLETED", rating: { score: 5, feedback: null } }, // STUB:
    { ref: "VIS-00153", patient: GRACE, carer: SOLA, day: "2026-11-11", slot: ["08:00", "09:00"], status: "MISSED" }, // STUB:
    { ref: "VIS-00152", patient: NGOZI, carer: GBEMI, day: "2026-11-06", slot: ["10:00", "11:00"], actual: ["10:02", "11:12"], status: "COMPLETED", incident: true }, // STUB:
    { ref: "VIS-00151", patient: MUSA, carer: GBEMI, day: "2026-10-28", slot: ["10:00", "11:00"], status: "CANCELED" }, // STUB:
    { ref: "VIS-00150", patient: NGOZI, carer: DANIEL, day: "2026-10-26", slot: ["10:00", "11:00"], actual: ["10:00", "11:10"], status: "COMPLETED" }, // STUB:
    { ref: "VIS-00149", patient: JOSEPH, carer: MARY, day: "2026-10-22", slot: ["10:00", "11:00"], status: "MISSED" }, // STUB:
    { ref: "VIS-00148", patient: JOSEPH, carer: MARY, day: "2026-10-20", slot: ["10:00", "11:00"], actual: ["09:58", "10:58"], status: "COMPLETED" }, // STUB:
];

/** The visits in progress, in map order. */
export const LIVE_VISITS_STUB: LiveVisit[] = LIVE_SEEDS.map(seed => ({
    ...toVisit(seed),
    actualStart: at(seed.day, seed.actual[0]),
    live: seed.live,
}));

/** Every visit, latest scheduled first. */
export const VISITS_STUB: Visit[] = [
    ...OTHER_SEEDS.map(toVisit),
    ...LIVE_VISITS_STUB,
].sort((a, b) => b.scheduledStart.localeCompare(a.scheduledStart));

export const findVisit = (ref: string) => VISITS_STUB.find(v => v.ref === ref);

export const minutesBetween = (start: string, end: string) =>
    Math.round((Date.parse(end) - Date.parse(start)) / 60_000);

/**
 * The list's Duration: how long the visit took (or has run so far), the
 * planned length before it starts, and null when it never happened.
 */
export function visitMinutes(visit: Visit, now: string): number | null {
    if (visit.actualStart) {
        return minutesBetween(visit.actualStart, visit.actualEnd ?? now);
    }
    if (visit.status === "UPCOMING" || visit.status === "OVERDUE") {
        return minutesBetween(visit.scheduledStart, visit.scheduledEnd);
    }
    return null;
}

/** Where a visit in progress stands on the live map (spec 0017). */
export type LivePhase = "CHECKED_IN" | "CHECKED_OUT" | "CONCERN";

export function livePhase(visit: LiveVisit): LivePhase {
    if (!visit.live.liveness.verified) return "CONCERN";
    return visit.actualEnd ? "CHECKED_OUT" : "CHECKED_IN";
}
