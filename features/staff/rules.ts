import type { StaffRole } from "@/features/staff/types";

/* The limits and word lists Staff Management's forms keep (spec 0012). */

/** ASSUMED: the API gives no lengths for these. */
export const STAFF_LIMITS = {
    fullName: 120,
    statusDetails: 500,
    typeName: 60,
    typeDescription: 200,
} as const;

export const STAFF_PAGE_SIZE = 10;
export const STAFF_TYPE_PAGE_SIZE = 9;
/** One read big enough to suggest competencies from. */
export const SUGGESTION_TYPES = 100;

export const ROLE_LABEL: Record<StaffRole, string> = {
    CARER: "Carer",
    SUPERVISOR: "Supervisor",
};

/** Needs the details filled in. */
export const OTHER_REASON = "Other";
/** ASSUMED: the wording. The words are sent as they read. */
export const SUSPENSION_REASONS = [
    "Expired certification",
    "Safeguarding concern",
    "Misconduct under investigation",
    "Failed identity verification",
    "Extended leave",
    OTHER_REASON,
] as const;
/** ASSUMED: the wording. The words are sent as they read. */
export const DEACTIVATION_REASONS = [
    "Resigned",
    "Contract ended",
    "Gross misconduct",
    "Expired certification",
    "Failed identity verification",
    OTHER_REASON,
] as const;
