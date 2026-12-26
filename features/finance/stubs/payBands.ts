/*
 * Placeholder pay bands. No endpoint serves these yet, so every value is a
 * stub (spec 0010). Settlements read the band list for "Resolve settlement";
 * the Pay bands screens list, create and edit them.
 */

import {
    STAFF_PEOPLE,
    type StaffPerson,
} from "@/features/finance/stubs/people";

export type PayBandStatus = "ACTIVE" | "ARCHIVED";

export type PayBand = {
    id: string;
    name: string;
    description: string;
    /** NGN per hour. */
    hourlyRate: number;
    /** Staff types the band applies to. */
    staffTypes: string[];
    carersAssigned: number;
    effectiveFrom: string;
    status: PayBandStatus;
    createdBy: StaffPerson;
    /** Last change (the list's Timestamp column). */
    updatedAt: string;
};

export const STAFF_TYPES = [
    "Junior Carer", // STUB:
    "Senior Carer", // STUB:
    "Care Assistant", // STUB:
    "Registered Nurse", // STUB:
    "Specialist Nurse", // STUB:
] as const;

type Seed = [
    name: string,
    rate: number,
    types: string[],
    carers: number,
    effective: string,
    updated: string,
    status: PayBandStatus,
    by: number,
];

// STUB: every row below.
const SEEDS: Seed[] = [
    [
        "Band A",
        2500,
        ["Junior Carer", "Care Assistant"],
        18,
        "2026-11-27",
        "2026-11-27T02:34:00+01:00",
        "ACTIVE",
        0,
    ],
    [
        "Band B",
        5000,
        ["Specialist Nurse"],
        6,
        "2026-11-25",
        "2026-11-25T02:02:00+01:00",
        "ACTIVE",
        1,
    ],
    [
        "Band C",
        2500,
        ["Senior Carer"],
        0,
        "2026-11-11",
        "2026-11-11T05:51:00+01:00",
        "ARCHIVED",
        2,
    ],
    [
        "Band D",
        4000,
        ["Registered Nurse"],
        9,
        "2026-10-28",
        "2026-10-28T06:42:00+01:00",
        "ACTIVE",
        3,
    ],
    [
        "Band E",
        2500,
        ["Senior Carer"],
        0,
        "2026-10-26",
        "2026-10-26T19:13:00+01:00",
        "ARCHIVED",
        4,
    ],
    [
        "Band F",
        3200,
        ["Senior Carer"],
        12,
        "2026-10-20",
        "2026-10-20T10:20:00+01:00",
        "ACTIVE",
        0,
    ],
];

export const PAY_BANDS_STUB: PayBand[] = SEEDS.map(
    ([name, rate, types, carers, effective, updated, status, by], index) => ({
        id: `band-${String.fromCharCode(97 + index)}`,
        name,
        description: `Hourly rate for ${types.join(" and ").toLowerCase()} visits.`,
        hourlyRate: rate,
        staffTypes: types,
        carersAssigned: carers,
        effectiveFrom: `${effective}T00:00:00+01:00`,
        status,
        createdBy: STAFF_PEOPLE[by],
        updatedAt: updated,
    }),
);

export function findPayBand(id: string) {
    return PAY_BANDS_STUB.find(band => band.id === id) ?? null;
}

/** Bands a settlement can be resolved against. */
export const ACTIVE_PAY_BANDS = PAY_BANDS_STUB.filter(
    band => band.status === "ACTIVE",
);
