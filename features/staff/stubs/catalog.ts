/*
 * Option lists for the staff screens (spec 0012). No endpoint serves these
 * yet, so every value is a stub, read off the Figma Staff Management frames.
 */

/** The roles in the Add Staff "Role" menu, in the Figma's order. */
export const STAFF_ROLES = {
    TENANT_ADMIN: "Tenant admin", // STUB:
    OPERATIONS_MANAGER: "Operations manager", // STUB:
    FINANCE_MANAGER: "Finance manager", // STUB:
    CLINICAL_MANAGER: "Clinical manager", // STUB:
    SUPPORT_AGENT: "Support agent", // STUB:
    SUPERVISOR: "Supervisor", // STUB:
    CARER: "Carer", // STUB:
} as const;

export type StaffRole = keyof typeof STAFF_ROLES;

export const ROLE_KEYS = Object.keys(STAFF_ROLES) as StaffRole[];

/** ASSUMED: care roles carry a staff type, a pay band and a start date. */
export const isCareRole = (role: StaffRole | null | undefined) =>
    role === "SUPERVISOR" || role === "CARER";

/** ASSUMED: only carers report to a supervisor. */
export const needsSupervisor = (role: StaffRole | null | undefined) =>
    role === "CARER";

/** The pay bands a staff type links to (the Create Staff Type frame). */
export type PayBandOption = { id: string; name: string; hourlyRate: number };

export const STAFF_PAY_BANDS: readonly PayBandOption[] = [
    { id: "band-a", name: "Band A", hourlyRate: 1500 }, // STUB:
    { id: "band-b", name: "Band B", hourlyRate: 2000 }, // STUB:
    { id: "band-c", name: "Band C", hourlyRate: 2500 }, // STUB:
    { id: "band-d", name: "Band D", hourlyRate: 3000 }, // STUB:
];

export function findBand(id: string | null | undefined) {
    return STAFF_PAY_BANDS.find(band => band.id === id) ?? null;
}

/** Competencies and certifications a staff type can require. */
export const COMPETENCY_CATALOG = [
    { id: "basic-care", name: "Basic Care Training" }, // STUB:
    { id: "first-aid", name: "First Aid Certification" }, // STUB:
    { id: "safeguarding", name: "Safeguarding Training" }, // STUB:
    { id: "moving-handling", name: "Moving & Handling" }, // STUB:
    { id: "medication", name: "Medication Administration" }, // STUB:
    { id: "care-certificate", name: "Care Certificate" }, // STUB:
    { id: "nmc", name: "NMC Registration" }, // STUB:
    { id: "bls", name: "Basic Life Support" }, // STUB:
    { id: "clinical-assessment", name: "Clinical Assessment" }, // STUB:
] as const;

export function competencyName(id: string) {
    return COMPETENCY_CATALOG.find(item => item.id === id)?.name ?? id;
}

/** Reasons in the Suspend Staff dialog. ASSUMED: the list. */
export const SUSPENSION_REASONS = [
    "Expired certification", // STUB:
    "Safeguarding concern", // STUB:
    "Misconduct under investigation", // STUB:
    "Failed identity verification", // STUB:
    "Extended leave", // STUB:
    "Other", // STUB:
] as const;

/** Reasons in the Deactivate Staff dialog. ASSUMED: the list. */
export const DEACTIVATION_REASONS = [
    "Resigned", // STUB:
    "Contract ended", // STUB:
    "Gross misconduct", // STUB:
    "Expired certification", // STUB:
    "Failed identity verification", // STUB:
    "Other", // STUB:
] as const;

/** Banks in the bank details dialog. */
export const BANKS = [
    "Access Bank", // STUB:
    "First Bank", // STUB:
    "GTBank", // STUB:
    "Kuda", // STUB:
    "Moniepoint", // STUB:
    "Opay", // STUB:
    "UBA", // STUB:
    "Zenith", // STUB:
] as const;

export const PAYOUT_FREQUENCIES = ["Weekly", "Bi-weekly", "Monthly"] as const; // STUB:

export const PAYOUT_DAYS = [
    "Monday", // STUB:
    "Tuesday", // STUB:
    "Wednesday", // STUB:
    "Thursday", // STUB:
    "Friday", // STUB:
] as const;

/** ASSUMED: a Nigerian account number (NUBAN) is 10 digits. */
export const ACCOUNT_NUMBER_LENGTH = 10;

/** ASSUMED: the longest additional details on a suspension or deactivation. */
export const STATUS_DETAILS_MAX = 500;
