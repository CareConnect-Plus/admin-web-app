import type {
    AssessmentRow,
    CarePlanDetail,
    CarePlanInput,
    Condition,
    Consent,
    ConsentEvent,
    FamilyMember,
    HealthProfile,
    PatientDetail,
    PatientDevice,
    PatientDose,
    PatientVisit,
} from "@/features/patients/types";
import { ageOf } from "@/features/patients/patientLabels";
import type { PickerOption } from "@/features/pickers/types";

/*
 * STUB: the mock patients (spec 0031). Values follow the Figma (nodes
 * 4458:48014 to 4458:52101). Only mock mode and the tests read this file.
 */

/** One mock patient and everything the group answers about them. */
export type MockPatient = {
    detail: PatientDetail;
    assessment: AssessmentRow | null;
    /** Newest first. */
    plans: CarePlanDetail[];
    health: HealthProfile;
    devices: PatientDevice[];
    visits: PatientVisit[];
    doses: PatientDose[];
    family: FamilyMember[];
    consents: Consent[];
    consentHistory: ConsentEvent[];
};

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** PC-000119 is `mockPatientId(119)`. */
export const mockPatientId = (n: number) => uuid(4, n);

const people = (kind: number, detail: string, names: string[]) =>
    names.map((name, i): PickerOption => ({
        id: uuid(kind, i + 1),
        name,
        detail,
    }));
export const MOCK_SUPERVISORS = people(5, "Supervisor", [
    "Kemi Olusanya",
    "Sarah Eze",
    "Esther Taiwo",
    "Sola Akinwale",
    "Gbemi Olatunde",
    "Nneka Obiora",
]);
export const MOCK_CARERS = people(6, "Carer", [
    "Sarah Eze",
    "Esther Taiwo",
    "Sola Akinwale",
    "Gbemi Olatunde",
    "Grace Okonkwo",
]);

const at = (day: string, time: string) =>
    new Date(`${day}T${time}:00+01:00`).toISOString();
const RECORDED = at("2026-11-27", "09:42");

const INTAKE =
    "Recovering from hip surgery. Needs support with bathing, dressing and safe mobility at home. Uses a walking frame. Family requests a morning visit; daughter is the primary contact.";

const ASSESSMENT: AssessmentRow = {
    id: uuid(7, 1),
    assessedOn: "2026-12-06",
    assessedByName: "Kemi Olusanya",
    createdAt: at("2026-12-06", "09:42"),
    data: {
        physical: {
            mobility: "Uses a walking frame",
            personalCareNeeds: "Bathing, Dressing",
            continence: "Occasional incontinence",
            observations: INTAKE,
        },
        social: {
            livingEnvironment: "Private house or apartment",
            livingArrangement: "Lives with family",
            homeAccessibility: "Accessible entrance, Handrails available",
            familySupport: "Ngozi Adichie, daughter",
            safeguardingConcerns:
                "Patient's daughter reported that the patient is sometimes left alone for extended periods without support for daily activities.",
        },
        medicationReview: {
            currentMedications: "Metformin 500mg, twice daily",
            allergies: "Penicillin, skin rash",
        },
        cognitive: {
            orientation: "Fully oriented",
            memory: "Occasional forgetfulness",
            communication: "Communicates verbally",
        },
    },
};

const planInput = (supervisorId: string): CarePlanInput => ({
    needsSummary:
        "Support recovery after hip surgery, safe mobility and independence with daily personal care.",
    personalCare: ["Bathing", "Meal assistance", "Toileting"],
    personalCareNote:
        "Tidy the care area after each visit.\n\nCare tasks: Medication support, Check biometrics, Mobility support, Personal care support, Offer companionship, Meal assistance",
    mobilitySupport: "REQUIRES_ASSISTANCE",
    mobilityNotes:
        "Walking frame for all transfers. Provide close support and keep walkways clear.",
    dietaryRequirements:
        "Confirm dietary needs and allergies with the patient before each meal.",
    routine: {
        frequency: "Three times weekly",
        days: ["MON", "WED", "FRI"],
        durationMinutes: 60,
        startTime: "10:00",
        endTime: "11:00",
        carerIds: [MOCK_CARERS[4].id],
        supervisorId,
    },
    medications: [
        {
            name: "Ramipril",
            dosage: "2.5 mg",
            route: "Oral",
            frequency: "Once daily",
            times: ["10:00"],
            daysOfWeek: [],
            instructions: "",
        },
        {
            name: "Potassium chloride",
            dosage: "600 mg",
            route: "Oral",
            frequency: "Once daily",
            times: ["10:35"],
            daysOfWeek: [],
            instructions: "",
        },
    ],
});

const supervisorNamed = (id: string | undefined) =>
    MOCK_SUPERVISORS.find(person => person.id === id)?.name ?? null;

/** A plan as the detail endpoint answers it. */
export function mockPlan(
    version: CarePlanDetail["version"],
    plan: CarePlanInput,
    before: CarePlanDetail | undefined,
): CarePlanDetail {
    const keys = Object.keys(plan) as (keyof CarePlanInput)[];
    return {
        version,
        plan,
        carers: MOCK_CARERS.filter(carer =>
            plan.routine.carerIds?.includes(carer.id),
        ).map(({ id, name }) => ({ id, fullName: name })),
        supervisorName: supervisorNamed(plan.routine.supervisorId),
        comparedWithVersion: before?.version.version ?? null,
        changedFields: before
            ? keys.filter(
                  key =>
                      JSON.stringify(plan[key]) !==
                      JSON.stringify(before.plan[key]),
              )
            : [],
    };
}

const DR_IFEOMA = "Dr Ifeoma Eze";
const approvedPlan = (n: number, supervisorId: string) =>
    mockPlan(
        {
            id: uuid(8, n * 10 + 1),
            version: 1,
            status: "ACTIVE",
            createdByName: DR_IFEOMA,
            createdAt: RECORDED,
            updatedAt: null,
            approvedByName: DR_IFEOMA,
            approvedAt: at("2026-11-27", "10:24"),
        },
        planInput(supervisorId),
        undefined,
    );

const condition = (id: string | null, name: string): Condition => ({
    id,
    name,
    notes: null,
    diagnosedOn: null,
    authoredBy: id ? "CLINICIAN" : "PATIENT",
    addedByName: null,
    updatedAt: RECORDED,
});

const NO_HEALTH: HealthProfile = {
    conditions: [],
    medications: [],
    allergies: [],
    status: {
        mobilityStatus: null,
        cognitionStatus: null,
        reason: null,
        patientReportedMobility: null,
    },
    pendingUpdates: [],
    history: [],
};
const HEALTH: HealthProfile = {
    conditions: [
        {
            ...condition(uuid(9, 1), "Hypertension"),
            notes: "Blood pressure requires regular monitoring",
        },
        condition(null, "Post-operative hip recovery"),
    ],
    medications: (planInput("").medications ?? []).map((dose, i) => ({
        id: uuid(9, 10 + i),
        name: dose.name ?? "",
        dosage: dose.dosage ?? null,
        route: dose.route ?? null,
        frequency: dose.frequency ?? null,
        doseTimes: dose.times?.join(", ") ?? null,
        daysOfWeek: null,
        instructions: null,
        status: "ACTIVE",
        startDate: null,
        endDate: null,
        authoredBy: "CLINICIAN",
    })),
    allergies: [
        {
            id: uuid(9, 20),
            name: "Penicillin",
            reaction: "Rash and facial swelling",
            severity: "SEVERE",
            notes: null,
            authoredBy: "CLINICIAN",
            updatedAt: RECORDED,
        },
    ],
    status: {
        mobilityStatus: "Requires some assistance",
        cognitionStatus: "Occasionally disoriented",
        reason: "Requires support when walking and using stairs",
        patientReportedMobility: null,
    },
    pendingUpdates: [],
    history: [
        {
            id: uuid(9, 30),
            event: "STATUS_UPDATED",
            note: null,
            actorName: "Ngozi Nwosu",
            at: RECORDED,
        },
    ],
};

const device = (
    n: number,
    deviceType: string,
    deviceRef: string,
    manufacturer: string | null,
    model: string | null,
): PatientDevice => ({
    id: uuid(9, n),
    patientId: null,
    patientName: null,
    deviceType,
    deviceRef,
    label: null,
    manufacturer,
    model,
    status: "ACTIVE",
    connectionStatus: "CONNECTED",
    batteryPercent: null,
    inactivityHours: 24,
    linkedByName: null,
    linkedAt: RECORDED,
    lastSeenAt: null,
    unlinkedAt: null,
    lastReading: null,
    lastReadingAt: at("2026-11-27", "08:15"),
    alerts: 0,
});
/** Ids and refs are unique, as in the API. PC-000119 keeps the Figma's refs. */
const devicesOf = (n: number) =>
    DEVICES.map((d, i) => ({
        ...d,
        id: uuid(9, n * 1000 + i),
        deviceRef: n === 119 ? d.deviceRef : `${d.deviceRef}-${n}`,
    }));
const DEVICES = [
    device(40, "BLOOD_PRESSURE_MONITOR", "BP-0241", "Omron", "M7"),
    device(41, "GLUCOSE_METER", "GL-002", null, null),
];

const visit = (
    ref: string,
    day: string,
    slot: [string, string],
    actualMinutes: number | null,
    carer: PickerOption,
): PatientVisit => ({
    id: uuid(9, 100 + Number(ref.slice(-3))),
    visitRef: ref,
    patientId: null,
    patientName: null,
    patientCode: null,
    serviceType: null,
    scheduledStart: at(day, slot[0]),
    scheduledEnd: at(day, slot[1]),
    scheduledMinutes: 60,
    actualMinutes,
    carer: { id: carer.id, name: carer.name, avatarUrl: null },
    status: actualMinutes === null ? "MISSED" : "COMPLETED",
});
const VISITS = [
    visit("VIS-00124", "2026-11-27", ["08:00", "09:00"], 65, MOCK_CARERS[0]),
    visit("VIS-00109", "2026-11-25", ["10:00", "11:00"], 60, MOCK_CARERS[1]),
    visit("VIS-00098", "2026-11-11", ["08:00", "09:00"], null, MOCK_CARERS[2]),
    visit("VIS-00078", "2026-10-28", ["10:00", "11:00"], 70, MOCK_CARERS[3]),
];

const dose = (
    n: number,
    medication: string,
    dosage: string,
    time: string,
    carer: PickerOption | null,
    status: PatientDose["status"],
): PatientDose => ({
    id: uuid(9, 200 + n),
    medicationId: null,
    medication,
    dosage,
    route: "ORAL",
    patientId: null,
    patientName: null,
    patientCode: null,
    visitId: null,
    visitRef: null,
    scheduledAt: at("2026-11-27", time),
    recordedAt: carer ? at("2026-11-27", time) : null,
    barcodeStatus: null,
    carerName: carer?.name ?? null,
    status,
    reason: null,
});
const DOSES = [
    dose(1, "Lisinopril", "10mg", "08:00", MOCK_CARERS[0], "ADMINISTERED"),
    dose(2, "Amlodipine", "5mg", "10:00", MOCK_CARERS[1], "MISSED"),
    dose(3, "Atorvastatin", "20mg", "12:00", MOCK_CARERS[1], "ADMINISTERED"),
    dose(4, "Metformin", "500mg", "14:00", MOCK_CARERS[1], "BLOCKED"),
    dose(5, "Amlodipine", "5mg", "18:00", null, "PENDING"),
    dose(6, "Metformin", "500mg", "20:00", null, "PENDING"),
    dose(7, "Simvastatin", "40mg", "21:00", null, "PENDING"),
];

const CONSENTS: Consent[] = (
    [
        [
            "CARE",
            "Care Consent",
            "Allows the care team to deliver care at home.",
        ],
        [
            "NDPR_DATA_SHARING",
            "NDPR Data-Sharing Consent",
            "Allows care records to be shared with the people who need them.",
        ],
        [
            "DEVICE_DATA_INTEGRATION",
            "Device Data Consent",
            "Allows readings from linked devices to be collected.",
        ],
    ] as const
).map(([code, title, description]) => ({
    code,
    title,
    version: "1.0",
    description,
    required: code === "CARE",
    status: "ACTIVE",
    grantedAt: at("2026-12-10", "09:15"),
    withdrawnAt: null,
    downstreamState: "RUNNING",
    canWithdraw: true,
}));
const CONSENT_HISTORY: ConsentEvent[] = CONSENTS.map((consent, i) => ({
    id: uuid(9, 300 + i),
    reference: `EVT-${9044 + i}`,
    code: consent.code,
    title: consent.title,
    event: "GRANTED",
    method: "DIGITAL",
    requestedBy: null,
    relationship: null,
    reason: null,
    processedBy: "Kemi Olusanya",
    createdAt: at("2026-12-10", "09:15"),
}));

const member = (
    n: number,
    fullName: string,
    email: string,
    relationship: string,
    joined: boolean,
): FamilyMember => ({
    id: uuid(9, 400 + n),
    fullName,
    email,
    phone: null,
    relationship,
    accessLevel: "VIEW_ONLY",
    status: joined ? "REGISTERED" : "PENDING",
    consentStatus: joined ? "CAPTURED" : "PENDING",
    invitedAt: RECORDED,
    inviteExpiresAt: null,
    acceptedAt: joined ? RECORDED : null,
});

/** A patient nobody has assessed yet, as registration leaves them. */
export function newMockPatient(
    detail: Pick<PatientDetail, "id" | "patientCode" | "fullName"> &
        Partial<PatientDetail>,
): MockPatient {
    return {
        detail: {
            dateOfBirth: null,
            age: detail.dateOfBirth ? ageOf(detail.dateOfBirth) : null,
            gender: null,
            email: null,
            phone: null,
            address: null,
            ninMasked: null,
            avatarUrl: null,
            accountStatus: "INVITED",
            careStatus: "AWAITING_ASSESSMENT",
            emergencyContactName: null,
            emergencyContactRelationship: null,
            emergencyContactPhone: null,
            supervisorId: null,
            supervisorName: null,
            supervisorNotifiedAt: null,
            intakeNotes: null,
            registeredAt: null,
            registeredByName: null,
            registeredByRole: null,
            assessedOn: null,
            dischargeDate: null,
            dischargeReason: null,
            dischargeSummary: null,
            dischargedByName: null,
            ...detail,
        },
        assessment: null,
        plans: [],
        health: structuredClone(NO_HEALTH),
        devices: [],
        visits: [],
        doses: [],
        family: [],
        consents: CONSENTS.map(consent => ({
            ...consent,
            status: "NOT_CAPTURED",
            grantedAt: null,
            downstreamState: null,
            canWithdraw: false,
        })),
        consentHistory: [],
    };
}

type Row = [
    n: number,
    fullName: string,
    gender: "FEMALE" | "MALE",
    dateOfBirth: string,
    phone: string,
    supervisor: number,
    registered: string,
    careStatus: string,
];
// The Figma's five rows, then the patient its detail frames show, then two more.
// prettier-ignore
const ROWS: Row[] = [
    [128, "Amina Okafor", "FEMALE", "1948-03-14", "+2348101234567", 1, "2026-11-27", "CARE_ACTIVE"],
    [127, "Oluwole Adeyemi", "MALE", "1970-06-02", "+2347067890123", 2, "2026-11-25", "AWAITING_ASSESSMENT"],
    [126, "Grace Eze", "FEMALE", "1978-01-19", "+2348078901234", 3, "2026-11-11", "INACTIVE_CARE"],
    [125, "Musa Ibrahim", "MALE", "1947-08-30", "+2349056789012", 4, "2026-10-28", "CARE_ACTIVE"],
    [124, "Ngozi Nwosu", "FEMALE", "1967-04-11", "+2348167890123", 5, "2026-10-26", "CARE_PLAN_REQUIRED"],
    [119, "Uche Okonkwo", "MALE", "1950-09-20", "+2347012345678", 0, "2026-10-24", "CARE_ACTIVE"],
    [118, "Halima Yusuf", "FEMALE", "1955-12-05", "+2348034567812", 1, "2026-10-21", "AWAITING_ASSESSMENT"],
    [117, "Tunde Bakare", "MALE", "1961-02-23", "+2348123456790", 2, "2026-10-18", "AWAITING_ASSESSMENT"],
];

function toPatient([
    n,
    fullName,
    gender,
    dateOfBirth,
    phone,
    supervisor,
    registered,
    careStatus,
]: Row): MockPatient {
    const { id: supervisorId, name: supervisorName } =
        MOCK_SUPERVISORS[supervisor];
    const assessed = careStatus !== "AWAITING_ASSESSMENT";
    const planned = assessed && careStatus !== "CARE_PLAN_REQUIRED";
    const discharged = careStatus === "INACTIVE_CARE";
    const base = newMockPatient({
        id: mockPatientId(n),
        patientCode: `PC-000${n}`,
        fullName,
        gender,
        dateOfBirth,
        phone,
        careStatus,
        email: `${fullName.replace(" ", ".")}@example.com`.toLowerCase(),
        address: "14 Bode Thomas St, Surulere, Lagos",
        ninMasked: "*******7438",
        accountStatus: "ACTIVE",
        emergencyContactName: "Ngozi Adichie",
        emergencyContactRelationship: "Daughter",
        emergencyContactPhone: "+2348067891234",
        supervisorId,
        supervisorName,
        supervisorNotifiedAt: at(registered, "09:42"),
        intakeNotes: INTAKE,
        registeredAt: at(registered, "09:42"),
        registeredByName: "Sarah Yusuf",
        registeredByRole: "Operations Manager",
        assessedOn: assessed ? "2026-12-06" : null,
        ...(discharged
            ? {
                  dischargeDate: "2026-12-01",
                  dischargeReason: "CARE_NO_LONGER_REQUIRED",
                  dischargeSummary: "Recovered and independent at home.",
                  dischargedByName: "Sarah Yusuf",
              }
            : {}),
    });
    return {
        ...base,
        consents: CONSENTS,
        consentHistory: CONSENT_HISTORY.toReversed(),
        ...(assessed
            ? { assessment: ASSESSMENT, health: HEALTH, devices: devicesOf(n) }
            : {}),
        ...(planned
            ? {
                  plans: [approvedPlan(n, supervisorId)],
                  visits: VISITS,
                  doses: DOSES,
              }
            : {}),
    };
}

/** Uche: a draft over an approved plan, family, and an update to review. */
function fillUche(uche: MockPatient) {
    const [approved] = uche.plans;
    uche.plans.unshift(
        mockPlan(
            {
                ...approved.version,
                id: uuid(8, 1192),
                version: 2,
                status: "DRAFT",
                createdAt: at("2026-11-28", "09:15"),
                approvedByName: null,
                approvedAt: null,
            },
            {
                ...approved.plan,
                needsSummary: `${approved.plan.needsSummary} Evening support added.`,
                routine: {
                    ...approved.plan.routine,
                    frequency: "Daily",
                    days: [],
                },
            },
            approved,
        ),
    );
    uche.health.pendingUpdates = [
        {
            id: uuid(9, 50),
            section: "ALLERGIES",
            action: "UPDATE",
            targetId: uche.health.allergies[0].id,
            summary: "Allergy severity differs from the clinical record",
            proposed: {
                name: "Penicillin",
                reaction: "Rash and facial swelling",
                severity: "MILD",
            }, // ASSUMED: its keys
            status: "PENDING",
            submittedAt: at("2026-11-28", "10:20"),
            reviewedBy: null,
            reviewedAt: null,
            reviewNote: null,
        },
    ];
    uche.family = [
        member(1, "Sarah Okonkwo", "sarah.okonkwo@example.com", "SPOUSE", true),
    ];
}

/** Fresh copies, so one test's changes never reach the next. */
export function seedPatients(): MockPatient[] {
    const patients = ROWS.map(row => structuredClone(toPatient(row)));
    const uche = patients.find(p => p.detail.id === mockPatientId(119));
    if (uche) fillUche(uche);
    return patients;
}
