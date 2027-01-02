import type {
    MapPin,
    VisitCarer,
    VisitDetail,
    VisitStatus,
} from "@/features/visits/types";

/*
 * STUB: the mock visits (spec 0017). Values follow the Figma (node
 * 4458:57715). Only mock mode and the tests read this file.
 */

/** "Now" for the mock visits, so the live map opens as the Figma draws it. */
export const MOCK_VISITS_NOW = Date.parse("2026-12-08T10:32:00+01:00");

/** This visit's carer fails a liveness check a minute after the map opens. */
export const LATE_CONCERN = { ref: "VIS-00158", afterMs: 60_000 };

/** What the live map adds to a visit: on site now, or checked out today. */
type LivePart = Omit<
    MapPin,
    | "visitId"
    | "visitRef"
    | "visitStatus"
    | "carer"
    | "patientId"
    | "patientName"
    | "startedAt"
    | "elapsedSeconds"
>;
export type MockVisit = { detail: VisitDetail; live: LivePart | null };

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** VIS-00156 is `mockVisitId(156)`. */
export const mockVisitId = (n: number) => uuid(8, n);

const at = (day: string, time: string) =>
    new Date(`${day}T${time}:00+01:00`).toISOString();
const minutesBetween = (start: string, end: string) =>
    Math.round((Date.parse(end) - Date.parse(start)) / 60_000);

const carer = (n: number, name: string, photo = true): VisitCarer => ({
    id: uuid(6, n),
    name,
    avatarUrl: photo ? `/stub/avatars/carer-${n}.jpg` : null,
});
const SARAH = carer(1, "Sarah Eze");
const ESTHER = carer(2, "Esther Taiwo");
const SOLA = carer(3, "Sola Akinwale");
const GBEMI = carer(4, "Gbemi Olatunde");
// The fifth id is Grace Okonkwo's, as in `MOCK_CARERS`.
const DANIEL = { ...carer(5, "Daniel Obi"), id: uuid(6, 7) };
const MARY = carer(6, "Mary Adekunle");
const GRACE_O = carer(5, "Grace Okonkwo", false);

type Patient = { id: string; name: string; code: string };
const patient = (n: number, name: string): Patient => ({
    id: uuid(4, n),
    name,
    code: `PC-000${n}`,
});
const AMINA = patient(128, "Amina Okafor");
const OLUWOLE = patient(127, "Oluwole Adeyemi");
const GRACE = patient(126, "Grace Eze");
const MUSA = patient(125, "Musa Ibrahim");
const NGOZI = patient(124, "Ngozi Nwosu");
const ADEROMOYE = patient(123, "Sola Aderomoye");
const JOSEPH = patient(120, "Joseph Bello");

type Coordinates = { latitude: number; longitude: number };
const HOME: Coordinates = { latitude: 6.52441, longitude: 3.37921 };

type Seed = {
    ref: string;
    patient: Patient;
    carer: VisitCarer;
    day: string;
    /** Scheduled start and end, HH:mm. */
    slot: [string, string];
    /** Check in and check out, HH:mm. */
    actual?: [string, string | null];
    status: VisitStatus;
    rating?: { score: number; feedback: string | null };
    incident?: boolean;
    cancelReason?: string;
    live?: {
        area: string;
        address: string;
        /** Where the carer checked in or out, or the patient's address. */
        position: Coordinates;
        gps: boolean;
        /** The liveness status and when it was checked. */
        liveness: [string, string];
    };
};

function toVisit(seed: Seed): MockVisit {
    const { ref, day, slot, status, live } = seed;
    const [start, end] = (seed.actual ?? [null, null]).map(
        time => time && at(day, time),
    );
    const scheduledStart = at(day, slot[0]);
    const scheduledEnd = at(day, slot[1]);
    const done = status === "COMPLETED";
    const position = live
        ? live.gps
            ? live.position
            : { latitude: null, longitude: null }
        : HOME;
    return {
        detail: {
            id: mockVisitId(Number(ref.slice(-5))),
            visitRef: ref,
            patientId: seed.patient.id,
            patientName: seed.patient.name,
            patientCode: seed.patient.code,
            carer: seed.carer,
            serviceType: "Personal care",
            status,
            visitDate: day,
            scheduledStart,
            scheduledEnd,
            scheduledMinutes: minutesBetween(scheduledStart, scheduledEnd),
            actualStart: start,
            actualEnd: end,
            actualMinutes: start && end ? minutesBetween(start, end) : null,
            checkedIn: start !== null,
            checkIn: start ? { at: start, ...position } : null,
            checkOut: end ? { at: end, ...position } : null,
            emarStatus: done
                ? "COMPLETED"
                : status === "ACTIVE" || status === "OVERDUE"
                  ? "PENDING"
                  : "NOT_STARTED",
            biometricReadingsRecorded: done,
            incidentFlagged: seed.incident ?? false,
            patientPinCaptured: done,
            cancelReason: seed.cancelReason ?? null,
            visitNote: done
                ? "Assisted with morning hygiene and mobility. Medication administered as prescribed; readings recorded. Patient left comfortable with family present."
                : null,
            rating: seed.rating ? { ...seed.rating, ratedAt: end } : null,
        },
        live: live
            ? {
                  area: live.area,
                  address: live.address,
                  ...live.position,
                  locationSource: live.gps
                      ? end
                          ? "CHECK_OUT"
                          : "CHECK_IN"
                      : "PATIENT_ADDRESS",
                  locationAt: live.gps ? (end ?? start) : null,
                  livenessStatus: live.liveness[0],
                  livenessAt: at(day, live.liveness[1]),
                  carerPhone: "+2348101234567",
              }
            : null,
    };
}

const TODAY = "2026-12-08";

const LIVE_SEEDS: Seed[] = [
    {
        ref: "VIS-00163",
        patient: OLUWOLE,
        carer: ESTHER,
        day: TODAY,
        slot: ["08:30", "10:15"],
        actual: ["08:34", "10:20"],
        status: "COMPLETED",
        live: {
            area: "Oba Akran",
            address: "11 Oba Akran Avenue, Ikeja, Lagos",
            position: { latitude: 6.605, longitude: 3.3423 },
            gps: true,
            liveness: ["VERIFIED", "10:18"],
        },
    },
    {
        ref: "VIS-00162",
        patient: GRACE,
        carer: SOLA,
        day: TODAY,
        slot: ["09:45", "10:45"],
        actual: ["09:47", null],
        status: "ACTIVE",
        live: {
            area: "Oregun",
            address: "8 Kudirat Abiola Way, Oregun, Lagos",
            position: { latitude: 6.606, longitude: 3.3602 },
            gps: true,
            liveness: ["VERIFIED", "10:27"],
        },
    },
    {
        ref: "VIS-00161",
        patient: AMINA,
        carer: SARAH,
        day: TODAY,
        slot: ["10:00", "11:00"],
        actual: ["10:00", null],
        status: "ACTIVE",
        live: {
            area: "Allen",
            address: "24 Allen Avenue, Ikeja, Lagos",
            position: { latitude: 6.601, longitude: 3.353 },
            gps: true,
            liveness: ["NEEDS_ATTENTION", "10:29"],
        },
    },
    {
        ref: "VIS-00160",
        patient: MUSA,
        carer: GBEMI,
        day: TODAY,
        slot: ["09:00", "10:00"],
        actual: ["09:06", "10:12"],
        status: "COMPLETED",
        live: {
            area: "GRA",
            address: "5 Isaac John Street, Ikeja GRA, Lagos",
            position: { latitude: 6.5959, longitude: 3.3415 },
            gps: false,
            liveness: ["VERIFIED", "10:10"],
        },
    },
    {
        ref: "VIS-00159",
        patient: NGOZI,
        carer: DANIEL,
        day: TODAY,
        slot: ["10:00", "11:30"],
        actual: ["10:05", null],
        status: "ACTIVE",
        live: {
            area: "Opebi",
            address: "40 Opebi Road, Ikeja, Lagos",
            position: { latitude: 6.5928, longitude: 3.3528 },
            gps: true,
            liveness: ["VERIFIED", "10:29"],
        },
    },
    {
        ref: "VIS-00158",
        patient: JOSEPH,
        carer: MARY,
        day: TODAY,
        slot: ["09:45", "11:00"],
        actual: ["09:50", null],
        status: "ACTIVE",
        live: {
            area: "Opebi",
            address: "17 Adebola Street, Opebi, Lagos",
            position: { latitude: 6.5969, longitude: 3.365 },
            gps: true,
            liveness: ["VERIFIED", "10:25"],
        },
    },
];

const HAPPY =
    "The carer was professional, kind and attentive throughout the visit. They arrived on time, followed my care routine and made me feel comfortable. I'm very happy with the support provided.";

// prettier-ignore
const OTHER_SEEDS: Seed[] = [
    { ref: "VIS-00167", patient: AMINA, carer: SARAH, day: "2026-12-10", slot: ["08:00", "09:00"], status: "UPCOMING" },
    { ref: "VIS-00166", patient: GRACE, carer: SOLA, day: "2026-12-09", slot: ["10:00", "11:00"], status: "UPCOMING" },
    { ref: "VIS-00165", patient: OLUWOLE, carer: ESTHER, day: "2026-12-09", slot: ["08:00", "09:00"], status: "UPCOMING" },
    { ref: "VIS-00164", patient: ADEROMOYE, carer: GBEMI, day: TODAY, slot: ["14:00", "15:00"], status: "UPCOMING" },
    { ref: "VIS-00157", patient: ADEROMOYE, carer: GRACE_O, day: TODAY, slot: ["09:30", "10:30"], status: "OVERDUE" },
    { ref: "VIS-00156", patient: AMINA, carer: SARAH, day: "2026-11-29", slot: ["09:00", "10:00"], actual: ["09:03", "10:03"], status: "COMPLETED", rating: { score: 4, feedback: HAPPY } },
    { ref: "VIS-00155", patient: AMINA, carer: SARAH, day: "2026-11-27", slot: ["08:00", "09:00"], actual: ["08:00", "09:05"], status: "COMPLETED" },
    { ref: "VIS-00154", patient: OLUWOLE, carer: ESTHER, day: "2026-11-25", slot: ["10:00", "11:00"], actual: ["10:01", "11:01"], status: "COMPLETED", rating: { score: 5, feedback: null } },
    { ref: "VIS-00153", patient: GRACE, carer: SOLA, day: "2026-11-11", slot: ["08:00", "09:00"], status: "MISSED" },
    { ref: "VIS-00152", patient: NGOZI, carer: GBEMI, day: "2026-11-06", slot: ["10:00", "11:00"], actual: ["10:02", "11:12"], status: "COMPLETED", incident: true },
    { ref: "VIS-00151", patient: MUSA, carer: GBEMI, day: "2026-10-28", slot: ["10:00", "11:00"], status: "CANCELLED", cancelReason: "The patient was admitted to hospital the evening before the visit." },
    { ref: "VIS-00150", patient: NGOZI, carer: DANIEL, day: "2026-10-26", slot: ["10:00", "11:00"], actual: ["10:00", "11:10"], status: "COMPLETED" },
    { ref: "VIS-00149", patient: JOSEPH, carer: MARY, day: "2026-10-22", slot: ["10:00", "11:00"], status: "MISSED" },
    { ref: "VIS-00148", patient: JOSEPH, carer: MARY, day: "2026-10-20", slot: ["10:00", "11:00"], actual: ["09:58", "10:58"], status: "COMPLETED" },
];

/** Every visit, latest scheduled first. */
export const seedVisits = (): MockVisit[] =>
    [...OTHER_SEEDS, ...LIVE_SEEDS]
        .map(toVisit)
        .sort((a, b) =>
            (b.detail.scheduledStart ?? "").localeCompare(
                a.detail.scheduledStart ?? "",
            ),
        );
