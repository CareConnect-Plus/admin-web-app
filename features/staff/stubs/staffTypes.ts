/*
 * Placeholder staff types (spec 0012). No endpoint serves these yet, so
 * every value is a stub, read off the Figma Staff Types frames.
 */

export type StaffTypeStatus = "ACTIVE" | "ARCHIVED";

export type StackPerson = { fullName: string; avatarUrl: string | null };

export type RateChange = {
    hourlyRate: number;
    effectiveFrom: string;
    status: "ACTIVE" | "SUPERSEDED";
};

export type StaffType = {
    id: string;
    name: string;
    description: string;
    status: StaffTypeStatus;
    payBandIds: string[];
    competencyIds: string[];
    carersAssigned: number;
    /** A few assigned carers for the avatar stack. */
    sample: StackPerson[];
    effectiveFrom: string;
    createdBy: string;
    rateHistory: RateChange[];
};

const PEOPLE = {
    sarah: { fullName: "Sarah Eze", avatarUrl: "/stub/staff/sarah-eze.jpg" }, // STUB:
    esther: {
        fullName: "Esther Taiwo",
        avatarUrl: "/stub/staff/esther-taiwo.jpg",
    }, // STUB:
    sola: {
        fullName: "Sola Akinwale",
        avatarUrl: "/stub/staff/sola-akinwale.jpg",
    }, // STUB:
    nneka: {
        fullName: "Nneka Obiora",
        avatarUrl: "/stub/staff/nneka-obiora.jpg",
    }, // STUB:
    ola: { fullName: "Ola Rotimi", avatarUrl: null }, // STUB:
    ike: { fullName: "Ike Kalu", avatarUrl: null }, // STUB:
    amaka: { fullName: "Amaka Nwosu", avatarUrl: "/stub/staff/type-a2.jpg" }, // STUB:
} satisfies Record<string, StackPerson>;

// STUB: every record below.
export const STAFF_TYPES_STUB: StaffType[] = [
    {
        id: "type-senior-carer",
        name: "Senior Carer",
        description: "Leads care delivery and supports junior carers.",
        status: "ACTIVE",
        payBandIds: ["band-c"],
        competencyIds: ["medication", "moving-handling", "safeguarding"],
        carersAssigned: 18,
        sample: [PEOPLE.amaka, PEOPLE.ola, PEOPLE.sarah],
        effectiveFrom: "2026-12-01",
        createdBy: "Chuka Eze",
        rateHistory: [
            { hourlyRate: 2500, effectiveFrom: "2026-11-27", status: "ACTIVE" },
        ],
    },
    {
        id: "type-junior-carer",
        name: "Junior Carer",
        description: "Provides day-to-day personal care and support.",
        status: "ACTIVE",
        payBandIds: ["band-b"],
        competencyIds: ["care-certificate", "moving-handling", "safeguarding"],
        carersAssigned: 16,
        sample: [PEOPLE.sola, PEOPLE.nneka, PEOPLE.esther],
        effectiveFrom: "2026-11-15",
        createdBy: "Chuka Eze",
        rateHistory: [
            { hourlyRate: 2000, effectiveFrom: "2026-11-15", status: "ACTIVE" },
            {
                hourlyRate: 1800,
                effectiveFrom: "2026-06-01",
                status: "SUPERSEDED",
            },
        ],
    },
    {
        id: "type-specialist-nurse",
        name: "Specialist Nurse",
        description: "Delivers specialist clinical and nursing care.",
        status: "ACTIVE",
        payBandIds: ["band-d"],
        competencyIds: ["nmc", "bls", "clinical-assessment"],
        carersAssigned: 17,
        sample: [PEOPLE.sola, PEOPLE.ike, PEOPLE.amaka],
        effectiveFrom: "2026-10-01",
        createdBy: "Helen Adeyemi",
        rateHistory: [
            { hourlyRate: 3000, effectiveFrom: "2026-10-01", status: "ACTIVE" },
        ],
    },
    {
        id: "type-registered-nurse",
        name: "Registered Nurse",
        description: "Provides nursing care and oversees care plans.",
        status: "ACTIVE",
        payBandIds: ["band-c"],
        competencyIds: ["nmc", "bls", "medication"],
        carersAssigned: 6,
        sample: [PEOPLE.esther, PEOPLE.ike],
        effectiveFrom: "2026-09-01",
        createdBy: "Helen Adeyemi",
        rateHistory: [
            { hourlyRate: 2500, effectiveFrom: "2026-09-01", status: "ACTIVE" },
        ],
    },
    {
        id: "type-care-assistant",
        name: "Care Assistant",
        description: "Legacy role retained for existing assignments.",
        status: "ARCHIVED",
        payBandIds: ["band-a"],
        competencyIds: ["care-certificate", "moving-handling"],
        carersAssigned: 5,
        sample: [PEOPLE.nneka, PEOPLE.ola, PEOPLE.sola],
        effectiveFrom: "2025-01-10",
        createdBy: "Chuka Eze",
        rateHistory: [
            { hourlyRate: 1500, effectiveFrom: "2025-01-10", status: "ACTIVE" },
        ],
    },
];

export function findStaffType(id: string | null | undefined) {
    return STAFF_TYPES_STUB.find(type => type.id === id) ?? null;
}
