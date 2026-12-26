/*
 * Placeholder eMAR entries: one scheduled dose each, with its barcode scan,
 * outcome, missed dose follow up and any drug interaction block. No endpoint
 * serves these yet, so every value is a stub (spec 0011).
 */

import {
    CARERS,
    CLINICAL_PATIENTS,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/clinical/stubs/people";

export type EmarStatus = "ADMINISTERED" | "MISSED" | "BLOCKED" | "PENDING";
export type BarcodeStatus = "VERIFIED" | "NOT_VERIFIED" | "NONE" | "PENDING";

export type EmarInteraction = {
    drugs: string;
    flaggedAt: string;
    /** When in the visit it was raised, such as "Mid-visit". */
    stage: string;
    description: string;
    risks: string[];
    /** Set once a clinician acknowledges it. */
    reviewNote: string | null;
};

export type EmarAudit = { title: string; at: string; by: string };

export type EmarEntry = {
    id: string;
    patient: ClinicalPatient;
    medication: string;
    visitRef: string;
    visitDate: string;
    schedule: string;
    scheduledAt: string;
    carer: ClinicalPerson | null;
    status: EmarStatus;
    barcode: BarcodeStatus;
    scannedAt: string | null;
    administeredAt: string | null;
    missedLast7Days: number;
    consecutiveMisses: number;
    missedReason: string | null;
    followUpNote: string | null;
    interaction: EmarInteraction | null;
    visitStatus: string;
    /** Newest first. */
    audit: EmarAudit[];
};

/** ASSUMED: the shortest note an interaction acknowledgement accepts. */
export const INTERACTION_NOTE_MIN = 20;
/** ASSUMED: the shortest missed dose follow up note. */
export const FOLLOW_UP_NOTE_MIN = 10;
export const CLINICAL_NOTE_MAX = 2000;

const at = (day: string, time: string) => `${day}T${time}:00+01:00`;

const INTERACTION: EmarInteraction = {
    drugs: "Lisinopril + spironolactone",
    flaggedAt: at("2026-10-28", "08:28"),
    stage: "Mid-visit",
    description:
        "Using lisinopril alongside spironolactone may raise potassium to unsafe levels because both medications reduce how much potassium the body passes out.",
    risks: [
        "High blood potassium (hyperkalaemia).",
        "Irregular heartbeat or palpitations.",
        "Muscle weakness or fatigue.",
    ],
    reviewNote: null,
}; // STUB:

type Seed = {
    id: string;
    patient: number;
    medication: string;
    visitRef: string;
    day: string;
    carer: number | null;
    status: EmarStatus;
    barcode: BarcodeStatus;
    given?: string;
    missed?: [last7: number, consecutive: number];
};

const SEEDS: Seed[] = [
    {
        id: "emar-0123",
        patient: 0,
        medication: "Warfarin · 3 mg",
        visitRef: "VIS-00123",
        day: "2026-11-27",
        carer: 0,
        status: "ADMINISTERED",
        barcode: "VERIFIED",
        given: "09:05",
    }, // STUB:
    {
        id: "emar-0124",
        patient: 1,
        medication: "Metformin · 500 mg",
        visitRef: "VIS-00124",
        day: "2026-11-25",
        carer: null,
        status: "MISSED",
        barcode: "NONE",
        missed: [2, 2],
    }, // STUB:
    {
        id: "emar-0122",
        patient: 2,
        medication: "Amlodipine · 5 mg",
        visitRef: "VIS-00122",
        day: "2026-11-11",
        carer: 1,
        status: "ADMINISTERED",
        barcode: "NOT_VERIFIED",
        given: "10:15",
    }, // STUB:
    {
        id: "emar-0121",
        patient: 3,
        medication: "Atorvastatin · 20 mg",
        visitRef: "VIS-00121",
        day: "2026-10-28",
        carer: 3,
        status: "ADMINISTERED",
        barcode: "VERIFIED",
        given: "11:00",
    }, // STUB:
    {
        id: "emar-0120",
        patient: 4,
        medication: "Lisinopril · 10 mg",
        visitRef: "VIS-00120",
        day: "2026-10-28",
        carer: 2,
        status: "BLOCKED",
        barcode: "VERIFIED",
    }, // STUB:
    {
        id: "emar-0119",
        patient: 4,
        medication: "Metformin · 500 mg",
        visitRef: "VIS-00120",
        day: "2026-10-28",
        carer: 3,
        status: "PENDING",
        barcode: "PENDING",
    }, // STUB:
    {
        id: "emar-0118",
        patient: 5,
        medication: "Paracetamol · 1 g",
        visitRef: "VIS-00118",
        day: "2026-10-27",
        carer: 0,
        status: "ADMINISTERED",
        barcode: "VERIFIED",
        given: "08:40",
    }, // STUB:
];

function auditFor(seed: Seed, carer: string): EmarAudit[] {
    const time = (t: string) => at(seed.day, t);
    switch (seed.status) {
        case "ADMINISTERED":
            return [
                {
                    title: "Dose administered",
                    at: time(seed.given ?? "09:05"),
                    by: carer,
                },
                ...(seed.barcode === "VERIFIED"
                    ? [
                          {
                              title: "Packaging barcode verified",
                              at: time("09:04"),
                              by: carer,
                          },
                      ]
                    : []),
            ]; // STUB:
        case "MISSED":
            return [
                {
                    title: "Dose marked missed",
                    at: time("09:05"),
                    by: "System",
                },
                {
                    title: "Previous dose marked missed",
                    at: at("2026-11-24", "09:04"),
                    by: "System",
                },
            ]; // STUB:
        case "BLOCKED":
            return [
                {
                    title: "Interaction flagged · eMAR entry blocked",
                    at: time("08:28"),
                    by: "System",
                },
                {
                    title: "Packaging barcode verified",
                    at: time("08:26"),
                    by: "Carer",
                },
                { title: "Visit started", at: time("08:20"), by: "Carer" },
            ]; // STUB:
        case "PENDING":
            return [
                { title: "Visit started", at: time("09:05"), by: "Carer" },
                { title: "Dose scheduled", at: time("09:00"), by: "System" },
            ]; // STUB:
    }
}

export const EMAR_STUB: EmarEntry[] = SEEDS.map(seed => {
    const carer = seed.carer === null ? null : CARERS[seed.carer];
    return {
        id: seed.id,
        patient: CLINICAL_PATIENTS[seed.patient],
        medication: seed.medication,
        visitRef: seed.visitRef,
        visitDate: at(seed.day, "09:00"),
        schedule: "Daily at 9:00 AM", // STUB:
        scheduledAt: at(seed.day, "09:00"),
        carer,
        status: seed.status,
        barcode: seed.barcode,
        scannedAt:
            seed.barcode === "VERIFIED" || seed.barcode === "NOT_VERIFIED"
                ? at(seed.day, "09:04")
                : null,
        administeredAt: seed.given ? at(seed.day, seed.given) : null,
        missedLast7Days: seed.missed?.[0] ?? 0,
        consecutiveMisses: seed.missed?.[1] ?? 0,
        missedReason: null, // STUB:
        followUpNote: null,
        interaction: seed.status === "BLOCKED" ? { ...INTERACTION } : null,
        visitStatus: "Active", // STUB:
        audit: auditFor(seed, carer?.name ?? "Carer"),
    };
});

export const findEmarEntry = (id: string) => EMAR_STUB.find(e => e.id === id);

/** Blocked by an interaction no clinician has acknowledged yet. */
export const awaitsAcknowledgement = (e: EmarEntry) =>
    e.status === "BLOCKED" && e.interaction?.reviewNote === null;
