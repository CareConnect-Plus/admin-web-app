import { addDays, format, parseISO } from "date-fns";

import {
    NEWS2_PARAMETERS,
    SINGLE_BREACH_POINTS,
} from "@/features/clinical/rules";
import type {
    Activity,
    ClinicalThresholds,
    DoseDetail,
    DoseRow,
    EwsComponent,
    EwsReading,
    EwsRow,
    IncidentDetail,
    IncidentRow,
    Interaction,
    Review,
    ReviewDetail,
} from "@/features/clinical/types";
import { toIsoDate } from "@/lib/format";
import { mockPatientId } from "@/mocks/fixtures/patients";

/*
 * Made up clinical records for the mock API (spec 0011). Times count back from
 * when the store is seeded, so "today" always has doses.
 */

export type MockScores = {
    patient: Pick<EwsRow, "patientId" | "patientName" | "patientCode">;
    /** Newest first. */
    readings: EwsReading[];
};
export type MockClinical = {
    incidents: IncidentDetail[];
    doses: DoseDetail[];
    scores: MockScores[];
    thresholds: ClinicalThresholds;
    reviews: ReviewDetail[];
    /** Each device's own history, by device id. */
    deviceHistory: Record<string, Activity[]>;
};

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const mockIncidentId = (n: number) => uuid(6, n);
export const mockDoseId = (n: number) => uuid(6, 1000 + n);
export const mockReviewId = (n: number) => uuid(6, 2000 + n);

const hoursAgo = (hours: number) =>
    new Date(Date.now() - hours * 3_600_000).toISOString();
/** A calendar day in Lagos, this many days from today. */
export const mockDay = (days: number) =>
    format(addDays(parseISO(toIsoDate(new Date())), days), "yyyy-MM-dd");
/** A Lagos time today, or `days` from today. */
const todayAt = (time: string, days = 0) =>
    new Date(`${mockDay(days)}T${time}:00+01:00`).toISOString();

const NAMES: Record<number, string> = {
    128: "Amina Okafor",
    127: "Oluwole Adeyemi",
    126: "Grace Eze",
    125: "Musa Ibrahim",
    124: "Ngozi Nwosu",
    119: "Uche Okonkwo",
    118: "Halima Yusuf",
    117: "Tunde Bakare",
};
const patient = (n: number) => ({
    patientId: mockPatientId(n),
    patientName: NAMES[n],
    patientCode: `PC-000${n}`,
});

let entries = 0;
/** One history line. */
export const mockActivity = (
    event: string,
    actorName: string | null,
    at = new Date().toISOString(),
    note: string | null = null,
): Activity => ({ id: uuid(7, ++entries), event, actorName, at, note });

const incident = (
    n: number,
    patientNumber: number,
    hours: number,
    row: Pick<IncidentRow, "severity" | "category" | "status"> &
        Partial<IncidentRow>,
    detail: Partial<IncidentDetail> = {},
): IncidentDetail => ({
    incident: {
        id: mockIncidentId(n),
        reference: `INC-00${n}`,
        ...patient(patientNumber),
        visitId: null,
        visitRef: `VIS-00${n}`,
        reportedByName: "Sarah Eze",
        occurredAt: hoursAgo(hours + 1),
        reportedAt: hoursAgo(hours),
        escalated: false,
        overdue: row.status !== "RESOLVED" && hours > 48,
        ...row,
    },
    description:
        "The patient slipped on a wet bathroom floor while walking with support.",
    actionTaken: "Helped the patient to a chair and checked for injuries.",
    news2Score: 3,
    attachments: [],
    signOffNote: null,
    signedOffByName: null,
    signedOffAt: null,
    safeguardingRef: null,
    history: [mockActivity("INCIDENT_REPORTED", "Sarah Eze", hoursAgo(hours))],
    ...detail,
});

function seedIncidents(): IncidentDetail[] {
    const signedOff = (hours: number): Partial<IncidentDetail> => ({
        signOffNote:
            "Reviewed with the family. Non slip mats are now in place.",
        signedOffByName: "Helen Adeyemi",
        signedOffAt: hoursAgo(hours),
        history: [
            mockActivity("SIGNED_OFF", "Helen Adeyemi", hoursAgo(hours)),
            mockActivity(
                "INCIDENT_REPORTED",
                "Esther Taiwo",
                hoursAgo(hours + 20),
            ),
        ],
    });
    return [
        incident(
            128,
            128,
            3,
            { severity: "HIGH", category: "FALL", status: "OPEN" },
            {
                attachments: [
                    {
                        id: uuid(6, 9001),
                        fileName: "incident-photo-001.jpg",
                        contentType: "image/jpeg",
                        sizeBytes: 482_000,
                    },
                ],
            },
        ),
        incident(
            127,
            127,
            60,
            {
                severity: "CRITICAL",
                category: "SAFEGUARDING",
                status: "OPEN",
                escalated: true,
            },
            { safeguardingRef: "SG-00042" },
        ),
        incident(
            126,
            125,
            70,
            {
                severity: "MEDIUM",
                category: "MEDICATION_ERROR",
                status: "UNDER_REVIEW",
            },
            {
                history: [
                    mockActivity("UNDER_REVIEW", "Helen Adeyemi", hoursAgo(50)),
                    mockActivity(
                        "INCIDENT_REPORTED",
                        "Sarah Eze",
                        hoursAgo(70),
                    ),
                ],
            },
        ),
        incident(125, 119, 20, {
            severity: "LOW",
            category: "BEHAVIOUR",
            status: "OPEN",
        }),
        incident(
            124,
            124,
            90,
            { severity: "LOW", category: "INJURY", status: "RESOLVED" },
            signedOff(70),
        ),
        incident(
            123,
            118,
            120,
            { severity: "HIGH", category: "FALL", status: "RESOLVED" },
            signedOff(100),
        ),
        incident(122, 117, 30, {
            severity: null,
            category: "EQUIPMENT_FAILURE",
            status: "OPEN",
        }),
    ];
}

const dose = (
    n: number,
    patientNumber: number | null,
    status: DoseRow["status"],
    scheduledAt: string,
    row: Partial<DoseRow> = {},
    detail: Partial<DoseDetail> = {},
): DoseDetail => ({
    dose: {
        id: mockDoseId(n),
        medicationId: null,
        medication: "Amlodipine",
        dosage: "5mg",
        route: "ORAL",
        ...(patientNumber
            ? patient(patientNumber)
            : { patientId: null, patientName: null, patientCode: null }),
        visitId: null,
        visitRef: `VIS-00${n}`,
        scheduledAt,
        recordedAt: status === "ADMINISTERED" ? scheduledAt : null,
        barcodeStatus: status === "ADMINISTERED" ? "VERIFIED" : null,
        carerName: "Sarah Eze",
        status,
        reason: null,
        ...row,
    },
    instructions: "Take with water after food.",
    frequency: "Once daily",
    verificationMethod: status === "ADMINISTERED" ? "BARCODE" : null,
    barcodeIssue: null,
    interaction: null,
    missedLast7Days: 0,
    consecutiveMissed: 0,
    history: [],
    ...detail,
});

export const mockInteraction = (
    n: number,
    patch: Partial<Interaction> = {},
): Interaction => ({
    id: uuid(6, 3000 + n),
    warnings: "Warfarin with ibuprofen raises the risk of serious bleeding.",
    carerNote: "The family says the patient took ibuprofen this morning.",
    flaggedAt: hoursAgo(1),
    status: "PENDING",
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    ...patch,
});

const seedDoses = (): DoseDetail[] => [
    dose(
        120,
        128,
        "BLOCKED",
        todayAt("09:00"),
        { medication: "Warfarin" },
        { interaction: mockInteraction(120) },
    ),
    dose(121, 127, "ADMINISTERED", todayAt("08:00")),
    dose(
        122,
        125,
        "MISSED",
        todayAt("10:00"),
        { medication: "Metformin", dosage: "500mg", reason: "Patient asleep" },
        { missedLast7Days: 3, consecutiveMissed: 2 },
    ),
    dose(123, 119, "PENDING", todayAt("20:00"), { carerName: null }),
    dose(
        124,
        null,
        "BLOCKED",
        todayAt("12:00"),
        { medication: null },
        {
            interaction: mockInteraction(124, {
                warnings: null,
                carerNote: null,
            }),
        },
    ),
    dose(
        125,
        124,
        "BLOCKED",
        todayAt("09:00", -1),
        { medication: "Simvastatin" },
        {
            interaction: mockInteraction(125, {
                status: "WITHHOLD",
                reviewNote: "Hold this dose until the blood results are back.",
                reviewedBy: "Helen Adeyemi",
                reviewedAt: hoursAgo(20),
            }),
        },
    ),
    dose(126, 118, "ADMINISTERED", todayAt("08:00", -1)),
];

const PARTS: [EwsComponent["parameter"], string][] = [
    ["RESPIRATORY_RATE", "18 breaths/min"],
    ["SPO2", "96%"],
    ["TEMPERATURE", "37.2°C"],
    ["BLOOD_PRESSURE", "128/82 mmHg"],
    ["HEART_RATE", "84 bpm"],
    ["CONSCIOUSNESS", "Alert"],
    ["SUPPLEMENTAL_OXYGEN", "No"],
];

/** A reading whose first parts hold these points. Parts past `scored` are missing. */
const reading = (
    hours: number,
    points: number[],
    scored = NEWS2_PARAMETERS,
): EwsReading => ({
    readAt: hoursAgo(hours),
    score: points.reduce((sum, value) => sum + value, 0),
    parametersScored: scored,
    breach: false, // The handler works this out from the thresholds.
    visitId: null,
    visitRef: "VIS-00124",
    submittedBy: "Sarah Eze",
    components: PARTS.slice(0, scored).map(([parameter, value], i) => ({
        parameter,
        value,
        points: points[i] ?? 0,
    })),
});

const seedScores = (): MockScores[] => [
    {
        patient: patient(128),
        readings: [
            reading(1, [2, 2, 1, 1, 1]),
            reading(5, [2, 2, 1]),
            reading(9, [1, 1, 1]),
            ...Array.from({ length: 11 }, (_, i) => reading(20 + i * 24, [1])),
        ],
    },
    // Low, but one part alone is a breach.
    { patient: patient(127), readings: [reading(2, [3]), reading(8, [1])] },
    // Only 5 of the 7 readings were taken.
    { patient: patient(125), readings: [reading(3, [1, 1], 5)] },
    { patient: patient(119), readings: [reading(60, [1, 1])] },
    { patient: patient(118), readings: [] },
];

/** What the API says about a score, with the thresholds as they are now. */
export const isMockBreach = (
    { score, components }: EwsReading,
    { breachScore }: ClinicalThresholds,
) =>
    score >= breachScore ||
    components.some(({ points }) => (points ?? 0) >= SINGLE_BREACH_POINTS);

const review = (
    n: number,
    patientNumber: number,
    row: Pick<Review, "cycle" | "status" | "dueOn"> & Partial<Review>,
    history: Activity[] = [],
): ReviewDetail => ({
    review: {
        id: mockReviewId(n),
        ...patient(patientNumber),
        lastReviewOn: null,
        overdueAfterDays: 7,
        notes: null,
        reviewNote: null,
        completedAt: null,
        completedByName: null,
        scheduledByName: "Helen Adeyemi",
        ...row,
    },
    history: [
        ...history,
        mockActivity("REVIEW_SCHEDULED", "Helen Adeyemi", hoursAgo(700)),
    ],
});

const seedReviews = (): ReviewDetail[] => [
    review(1, 128, {
        cycle: "MONTHLY",
        status: "DUE_SOON",
        dueOn: mockDay(3),
        notes: "Check blood pressure trend.",
    }),
    // Set before our 30 day limit.
    review(2, 127, {
        cycle: "QUARTERLY",
        status: "UPCOMING",
        dueOn: mockDay(40),
        overdueAfterDays: 45,
    }),
    review(3, 125, {
        cycle: "TWO_WEEK",
        status: "OVERDUE",
        dueOn: mockDay(-12),
        lastReviewOn: mockDay(-26),
    }),
    review(
        4,
        124,
        {
            cycle: "MONTHLY",
            status: "COMPLETED",
            dueOn: mockDay(-1),
            lastReviewOn: mockDay(0),
            reviewNote: "Recovering well. Keep the current care plan.",
            completedAt: hoursAgo(2),
            completedByName: "Helen Adeyemi",
        },
        [mockActivity("REVIEW_COMPLETED", "Helen Adeyemi", hoursAgo(2))],
    ),
];

export function seedClinical(): MockClinical {
    return {
        incidents: seedIncidents(),
        doses: seedDoses(),
        scores: seedScores(),
        thresholds: {
            breachScore: 7,
            dataGapHours: 24,
            signedOff: false,
            updatedBy: null,
            updatedAt: null,
        },
        reviews: seedReviews(),
        deviceHistory: {},
    };
}
