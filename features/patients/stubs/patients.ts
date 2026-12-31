import * as React from "react";

import { wait } from "@/features/clinical/components/ClinicalBits";
import { CARERS } from "@/features/clinical/stubs/people";
import { applyIntake } from "@/features/patients/intakeHealth";
import { SUGGESTED_TASKS } from "@/features/patients/patientLabels";
import {
    DR_IFEOMA,
    KEMI,
    REGINA,
    SARAH_YUSUF,
    SUPERVISORS,
} from "@/features/patients/stubs/people";
import type {
    Assessment,
    CarePlan,
    CareRequest,
    HealthProfile,
    IntakeHealth,
    Patient,
    PatientConsentEvent,
    PatientDose,
    PatientInput,
    PatientVisit,
    Person,
} from "@/features/patients/types";

/*
 * STUB: patients until the endpoints exist (spec 0031). Values follow the Figma
 * (nodes 4458:48014 to 4458:52101). Replace this module with the queries and
 * mutations. Every screen shares one store, so a change on one shows on the
 * others until the page reloads.
 *
 * To see the empty list (node 4458:48125), start the store with `[]` below.
 */

const at = (day: string, time: string) => `${day}T${time}:00+01:00`;
const [SARAH, ESTHER, SOLA, GBEMI, GRACE] = CARERS;
const [, S_SARAH, S_ESTHER, S_SOLA, S_GBEMI, S_NNEKA] = SUPERVISORS;

const ESTHER_MANAGER: Person = { ...S_ESTHER, role: "Clinical Manager" }; // STUB:

const INTAKE =
    "Recovering from hip surgery. Needs support with bathing, dressing and safe mobility at home. Uses a walking frame. Family requests a morning visit; daughter is the primary contact."; // STUB:

const ASSESSMENT: Assessment = {
    completedAt: at("2026-12-06", "09:42"),
    mobility: "Uses a walking frame",
    personalCare: "Bathing, Dressing",
    continence: "Occasional incontinence",
    environment: "Private house or apartment",
    arrangement: "Lives with family",
    accessibility: "Accessible entrance, Handrails available",
    safeguarding:
        "Patient's daughter reported that the patient is sometimes left alone for extended periods without support for daily activities.",
    medications: [{ name: "Metformin", detail: "500mg · Twice daily" }],
    allergies: [{ name: "Penicillin", detail: "Skin rash" }],
    medicationNotes:
        "Reviewed the patient's prescribed asthma medication and inhaler usage. Medication appears appropriate based on the available care records. Recommend continued monitoring of adherence, symptom control and any reported side effects.",
    orientation: "Fully oriented",
    memory: "Occasional forgetfulness",
    communication: "Communicates verbally",
}; // STUB:

const PLAN: CarePlan = {
    version: 1,
    status: "APPROVED",
    createdAt: at("2026-11-27", "09:42"),
    createdBy: DR_IFEOMA,
    approvedAt: at("2026-11-27", "10:24"),
    approvedBy: DR_IFEOMA,
    summary:
        "Support recovery after hip surgery, safe mobility and independence with daily personal care.",
    personalCare: ["BATHING", "MEAL_ASSISTANCE", "TOILETING"],
    personalCareNotes: "Offer companionship and tidy the care area (optional)",
    tasks: SUGGESTED_TASKS,
    mobility: "ASSISTANCE",
    mobilityNotes:
        "Walking frame for all transfers. Provide close support and keep walkways clear.",
    dietary:
        "Confirm dietary needs and allergies with the patient before each meal.",
    frequency: "THREE_WEEKLY",
    days: ["MON", "WED", "FRI"],
    duration: "60",
    startTime: "10:00",
    endTime: "11:00",
    carers: [GRACE],
    supervisor: KEMI,
    medications: [
        {
            id: "dose-1",
            name: "Ramipril",
            dosage: "2.5 mg",
            route: "ORAL",
            frequency: "ONCE",
            time: "10:00",
            instructions: "",
        },
        {
            id: "dose-2",
            name: "Potassium chloride",
            dosage: "600 mg",
            route: "ORAL",
            frequency: "ONCE",
            time: "10:35",
            instructions: "",
        },
    ],
}; // STUB:

const DRAFT_TWO: CarePlan = {
    ...PLAN,
    version: 2,
    status: "DRAFT",
    createdAt: at("2026-11-28", "09:15"),
    approvedAt: null,
    approvedBy: null,
    frequency: "DAILY",
    days: [],
    summary: `${PLAN.summary} Evening support added.`,
}; // STUB:

const RECORDED = at("2026-11-27", "09:42"); // STUB:

const HEALTH: HealthProfile = {
    diagnoses: [
        {
            id: "dx-1",
            name: "Hypertension",
            author: "CLINICIAN",
            recordedAt: RECORDED,
            notes: "Blood pressure requires regular monitoring",
        },
        {
            id: "dx-2",
            name: "Post-operative hip recovery",
            author: "PATIENT",
            recordedAt: RECORDED,
            notes: "",
        },
    ],
    medications: PLAN.medications.map(dose => ({
        id: dose.id,
        name: dose.name,
        dosage: dose.dosage,
        frequency: "Once daily",
        time: dose.time,
        route: dose.route,
        notes: "",
        author: "CLINICIAN",
        recordedAt: RECORDED,
    })),
    allergies: [
        {
            id: "al-1",
            name: "Penicillin",
            reaction: "Rash and facial swelling",
            severity: "HIGH",
            notes: "",
            author: "CLINICIAN",
            recordedAt: RECORDED,
        },
    ],
    mobility: {
        level: "SOME",
        author: "CLINICIAN",
        recordedAt: RECORDED,
        notes: "Requires support when walking and using stairs",
    },
    cognition: {
        level: "OCCASIONAL",
        author: "CLINICIAN",
        recordedAt: RECORDED,
        notes: "Occasionally forgets recent conversations and may need reminders",
    },
    devices: [
        {
            id: "BP-0241",
            name: "Blood pressure monitor",
            detail: "Omron M7 · BP-0241",
            lastSyncedAt: at("2026-11-27", "08:15"),
        },
        {
            id: "GL-002",
            name: "Glucose monitor",
            detail: "Device ID: GL-002",
            lastSyncedAt: at("2026-11-27", "08:15"),
        },
    ],
    conflict: null,
    updatedAt: RECORDED,
    updatedBy: { name: "Ngozi Nwosu", role: "Supervisor", avatarUrl: null },
}; // STUB:

const NO_HEALTH: HealthProfile = {
    diagnoses: [],
    medications: [],
    allergies: [],
    mobility: null,
    cognition: null,
    devices: [],
    conflict: null,
    updatedAt: null,
    updatedBy: null,
};

/** STUB: what registration records, before anyone has assessed the patient. */
const INTAKE_HEALTH: IntakeHealth = {
    conditions: ["Asthma", "Hypertension"],
    allergies: [
        { id: "al-1", name: "Penicillin", reaction: "Skin rash", notes: "" },
    ],
    medications: [
        {
            id: "med-1",
            name: "Amlodipine",
            dosage: "5mg",
            frequency: "Once daily",
        },
        {
            id: "med-2",
            name: "Metformin",
            dosage: "500 mg",
            frequency: "Twice daily",
        },
    ],
}; // STUB:

const visit = (
    ref: string,
    day: string,
    slot: [string, string],
    minutes: number | null,
    carer: Person,
): PatientVisit => ({
    ref,
    start: at(day, slot[0]),
    end: at(day, slot[1]),
    minutes,
    carer,
    status: minutes === null ? "MISSED" : "COMPLETED",
}); // STUB:

const VISITS: PatientVisit[] = [
    visit("VIS-00124", "2026-11-27", ["08:00", "09:00"], 65, SARAH),
    visit("VIS-00109", "2026-11-25", ["10:00", "11:00"], 60, ESTHER),
    visit("VIS-00098", "2026-11-11", ["08:00", "09:00"], null, SOLA),
    visit("VIS-00078", "2026-10-28", ["10:00", "11:00"], 70, GBEMI),
]; // STUB:

// STUB: every dose below.
// prettier-ignore
const DOSES: PatientDose[] = [
    { id: "emar-1", medication: "Lisinopril", dosage: "10mg", route: "ORAL", frequency: "ONCE", times: ["08:00"], updatedBy: S_SARAH, status: "ADMINISTERED" },
    { id: "emar-2", medication: "Amlodipine", dosage: "5mg", route: "ORAL", frequency: "TWICE", times: ["10:00", "18:00"], updatedBy: ESTHER_MANAGER, status: "MISSED" },
    { id: "emar-3", medication: "Atorvastatin", dosage: "20mg", route: "ORAL", frequency: "ONCE", times: ["12:00"], updatedBy: ESTHER_MANAGER, status: "ADMINISTERED" },
    { id: "emar-4", medication: "Metformin", dosage: "500mg", route: "ORAL", frequency: "TWICE", times: ["14:00", "20:00"], updatedBy: ESTHER_MANAGER, status: "BLOCKED" },
];

const REQUEST: CareRequest = {
    status: "PENDING",
    careType: "Personal care",
    needs: [
        "Dressing / Undressing",
        "Meal assistance",
        "Physiotherapy exercises",
        "Cognitive support",
    ],
    frequency: "DAILY",
    days: [],
    startTime: "08:00",
    endTime: "10:00",
    submittedAt: at("2026-12-10", "09:15"),
    submittedBy: "Oluwole Adeyemi (Self)",
    decidedAt: null,
    decidedBy: null,
    reason: null,
}; // STUB:

const consent = (
    ref: string,
    type: PatientConsentEvent["type"],
): PatientConsentEvent => ({
    ref,
    type,
    status: "GRANTED",
    at: at("2026-12-10", "09:15"),
    method: "DIGITAL",
    processedBy: KEMI.name,
}); // STUB:

const CONSENTS = [
    consent("EVT-9046", "DEVICE_DATA"),
    consent("EVT-9045", "NDPR_DATA_SHARING"),
    consent("EVT-9044", "CARE"),
]; // STUB:

/** STUB: a patient whose care is running; the rows below change what differs. */
function patient(
    row: Pick<
        Patient,
        | "id"
        | "code"
        | "firstName"
        | "lastName"
        | "phone"
        | "birthDate"
        | "gender"
        | "supervisor"
        | "status"
    > & { registered: string } & Partial<Patient>,
): Patient {
    const { registered, ...rest } = row;
    const assessed = row.status !== "AWAITING_ASSESSMENT";
    const planned = row.status === "CARE_ACTIVE" || row.status === "INACTIVE";
    return {
        email: `${row.firstName}.${row.lastName}@example.com`.toLowerCase(),
        address: "14 Bode Thomas St, Surulere, Lagos",
        proofOfAddress: {
            name: `Utility_bill_${row.firstName}_${row.lastName}.pdf`,
            sizeBytes: 245_000,
        },
        nin: "68714867438",
        contact: {
            name: "Ngozi Adichie",
            relationship: "Daughter",
            phone: "+2348067891234",
        },
        intakeNotes: INTAKE,
        canWalk: false,
        mobilityAids: ["Walker / Walking frame"],
        medicalInfo: "",
        registeredAt: at(registered, "09:42"),
        registeredBy: SARAH_YUSUF,
        notifiedAt: at(registered, "09:42"),
        assessment: assessed ? ASSESSMENT : null,
        carePlans: planned ? [{ ...PLAN, supervisor: row.supervisor }] : [],
        health: assessed
            ? HEALTH
            : applyIntake(
                  NO_HEALTH,
                  INTAKE_HEALTH,
                  SARAH_YUSUF,
                  at(registered, "09:42"),
              ),
        visits: planned ? VISITS : [],
        doses: planned ? DOSES : [],
        careRequest: null,
        family: [],
        consents: CONSENTS,
        discharge: null,
        ...rest,
    };
}

// STUB: the Figma's five rows, then the patient its detail frames show, then
// two more to reach its total of 8.
// prettier-ignore
export const PATIENTS_STUB: readonly Patient[] = [
    patient({ id: "pc-128", code: "PC-000128", firstName: "Amina", lastName: "Okafor", gender: "FEMALE", birthDate: "1948-03-14", phone: "+2348101234567", supervisor: S_SARAH, registered: "2026-11-27", status: "CARE_ACTIVE" }),
    patient({ id: "pc-127", code: "PC-000127", firstName: "Oluwole", lastName: "Adeyemi", gender: "MALE", birthDate: "1970-06-02", phone: "+2347067890123", supervisor: S_ESTHER, registered: "2026-11-25", status: "AWAITING_ASSESSMENT", careRequest: REQUEST }),
    patient({ id: "pc-126", code: "PC-000126", firstName: "Grace", lastName: "Eze", gender: "FEMALE", birthDate: "1978-01-19", phone: "+2348078901234", supervisor: S_SOLA, registered: "2026-11-11", status: "INACTIVE", discharge: { reason: "Care no longer required", date: "2026-12-01", note: "Recovered and independent at home." } }),
    patient({ id: "pc-125", code: "PC-000125", firstName: "Musa", lastName: "Ibrahim", gender: "MALE", birthDate: "1947-08-30", phone: "+2349056789012", supervisor: S_GBEMI, registered: "2026-10-28", status: "CARE_ACTIVE" }),
    patient({ id: "pc-124", code: "PC-000124", firstName: "Ngozi", lastName: "Nwosu", gender: "FEMALE", birthDate: "1967-04-11", phone: "+2348167890123", supervisor: S_NNEKA, registered: "2026-10-26", status: "CARE_PLAN_REQUIRED", careRequest: { ...REQUEST, frequency: "TWICE_WEEKLY", days: ["TUE", "THU"], submittedBy: "Ngozi Adichie (Daughter)" } }),
    patient({
        id: "pc-119", code: "PC-000119", firstName: "Uche", lastName: "Okonkwo", gender: "MALE", birthDate: "1950-09-20", email: "uche.n@example.com", phone: "+2347012345678", supervisor: KEMI, registered: "2026-10-24", status: "CARE_ACTIVE",
        carePlans: [DRAFT_TWO, PLAN],
        health: { ...HEALTH, conflict: { allergyId: "al-1", severity: "LOW", reaction: "Rash and facial swelling", by: "Uche Okonkwo", at: at("2026-11-28", "10:20") }, updatedBy: REGINA },
        family: [
            { id: "fam-1", name: "Sarah Okonkwo", email: "sarah.okonkwo@example.com", relationship: "Wife", consent: "CAPTURED", status: "REGISTERED" },
            { id: "fam-2", name: "Ngozi Okonkwo", email: "n.okonkwo@example.com", relationship: "Daughter", consent: "CAPTURED", status: "REGISTERED" },
            { id: "fam-3", name: "Joseph Okonkwo", email: "josephokonkwo@example.com", relationship: "Son", consent: "PENDING", status: "PENDING" },
        ],
    }),
    patient({ id: "pc-118", code: "PC-000118", firstName: "Halima", lastName: "Yusuf", gender: "FEMALE", birthDate: "1955-12-05", phone: "+2348034567812", supervisor: S_SARAH, registered: "2026-10-21", status: "AWAITING_ASSESSMENT" }),
    patient({ id: "pc-117", code: "PC-000117", firstName: "Tunde", lastName: "Bakare", gender: "MALE", birthDate: "1961-02-23", phone: "+2348123456790", supervisor: S_ESTHER, registered: "2026-10-18", status: "AWAITING_ASSESSMENT" }),
];

let store: readonly Patient[] = PATIENTS_STUB; // STUB: or []
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every patient. Tests use it to start clean. */
export function setPatientsStub(next: readonly Patient[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** STUB: every patient now. The hook and the tests read it. */
export const readPatientsStub = () => store;

/** STUB: becomes the patient list query, and the detail query for one patient. */
export function usePatientsStub() {
    return React.useSyncExternalStore(
        subscribe,
        readPatientsStub,
        readPatientsStub,
    );
}

/** STUB: becomes the medication list query. */
export const MEDICATION_NAMES = [
    "Amlodipine",
    "Atorvastatin",
    "Lisinopril",
    "Metformin",
    "Potassium chloride",
    "Ramipril",
    "Salbutamol",
    "Warfarin",
]; // STUB:

/** STUB: a new row id, which the server will give. */
export const stubId = (prefix: string) =>
    `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

/** STUB: becomes one mutation for each action; `change` builds the new record. */
export async function changePatientStub(
    id: string,
    change: (patient: Patient) => Patient,
) {
    await wait(500);
    setPatientsStub(store.map(item => (item.id === id ? change(item) : item)));
}

/** STUB: becomes the register patient mutation. */
export async function createPatientStub(
    input: PatientInput,
    intake: IntakeHealth,
    by: Person,
) {
    await wait(500);
    const next =
        Math.max(116, ...store.map(item => Number(item.code.slice(3)))) + 1;
    const now = new Date().toISOString();
    setPatientsStub([
        {
            ...input,
            id: `pc-${next}`,
            code: `PC-${String(next).padStart(6, "0")}`,
            status: "AWAITING_ASSESSMENT",
            registeredAt: now,
            registeredBy: by,
            notifiedAt: now,
            assessment: null,
            carePlans: [],
            health: applyIntake(NO_HEALTH, intake, by, now),
            visits: [],
            doses: [],
            careRequest: null,
            family: [],
            consents: [],
            discharge: null,
        },
        ...store,
    ]);
}
