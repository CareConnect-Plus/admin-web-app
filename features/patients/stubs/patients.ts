import * as React from "react";

import { wait } from "@/features/clinical/components/ClinicalBits";
import { CARERS } from "@/features/clinical/stubs/people";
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
    HealthProfile,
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
            diagnosedOn: null,
            notes: "Blood pressure requires regular monitoring",
        },
        {
            id: "dx-2",
            name: "Post-operative hip recovery",
            author: "PATIENT",
            recordedAt: RECORDED,
            diagnosedOn: null,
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

const dose = (
    id: number,
    medication: string,
    visitRef: string,
    date: string,
    time: string | null,
    rest: Pick<PatientDose, "barcode" | "carer" | "status">,
): PatientDose => ({
    id: `dose-${id}`,
    medication,
    visitRef,
    date,
    givenAt: time && at(date, time),
    ...rest,
}); // STUB:

// STUB: every dose below.
// prettier-ignore
const DOSES: PatientDose[] = [
    dose(1, "Warfarin · 3 mg", "VIS-00123", "2026-11-27", "09:05", { barcode: "VERIFIED", carer: SARAH, status: "ADMINISTERED" }),
    dose(2, "Metformin · 500 mg", "VIS-00124", "2026-11-25", null, { barcode: "NONE", carer: null, status: "MISSED" }),
    dose(3, "Amlodipine · 5 mg", "VIS-00122", "2026-11-11", "10:15", { barcode: "NOT_VERIFIED", carer: ESTHER, status: "ADMINISTERED" }),
    dose(4, "Atorvastatin · 20 mg", "VIS-00121", "2026-10-28", "11:00", { barcode: "VERIFIED", carer: GBEMI, status: "ADMINISTERED" }),
    dose(5, "Lisinopril · 10 mg", "VIS-00120", "2026-10-28", null, { barcode: "VERIFIED", carer: SOLA, status: "BLOCKED" }),
    dose(6, "Metformin · 500 mg", "VIS-00120", "2026-10-28", null, { barcode: "PENDING", carer: GBEMI, status: "PENDING" }),
];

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
        nin: "68714867438",
        contact: {
            name: "Ngozi Adichie",
            relationship: "Daughter",
            phone: "+2348067891234",
        },
        intakeNotes: INTAKE,
        registeredAt: at(registered, "09:42"),
        registeredBy: SARAH_YUSUF,
        notifiedAt: at(registered, "09:42"),
        assessment: assessed ? ASSESSMENT : null,
        carePlans: planned ? [{ ...PLAN, supervisor: row.supervisor }] : [],
        health: assessed ? HEALTH : NO_HEALTH,
        visits: planned ? VISITS : [],
        doses: planned ? DOSES : [],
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
    patient({ id: "pc-127", code: "PC-000127", firstName: "Oluwole", lastName: "Adeyemi", gender: "MALE", birthDate: "1970-06-02", phone: "+2347067890123", supervisor: S_ESTHER, registered: "2026-11-25", status: "AWAITING_ASSESSMENT" }),
    patient({ id: "pc-126", code: "PC-000126", firstName: "Grace", lastName: "Eze", gender: "FEMALE", birthDate: "1978-01-19", phone: "+2348078901234", supervisor: S_SOLA, registered: "2026-11-11", status: "INACTIVE", discharge: { reason: "Care no longer required", date: "2026-12-01", note: "Recovered and independent at home." } }),
    patient({ id: "pc-125", code: "PC-000125", firstName: "Musa", lastName: "Ibrahim", gender: "MALE", birthDate: "1947-08-30", phone: "+2349056789012", supervisor: S_GBEMI, registered: "2026-10-28", status: "CARE_ACTIVE" }),
    patient({ id: "pc-124", code: "PC-000124", firstName: "Ngozi", lastName: "Nwosu", gender: "FEMALE", birthDate: "1967-04-11", phone: "+2348167890123", supervisor: S_NNEKA, registered: "2026-10-26", status: "CARE_PLAN_REQUIRED" }),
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
export async function createPatientStub(input: PatientInput, by: Person) {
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
            health: NO_HEALTH,
            visits: [],
            doses: [],
            family: [],
            consents: [],
            discharge: null,
        },
        ...store,
    ]);
}
