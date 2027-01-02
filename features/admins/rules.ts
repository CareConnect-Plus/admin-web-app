import { adminName } from "@/features/admins/adminStatus";
import type {
    AdminStatusChange,
    PlatformAdminDetail,
} from "@/features/admins/types";
import { formatDate } from "@/lib/format";

/* The word lists, refusals and comparisons Admin Management keeps (spec 0028). */

export const ADMINS_PAGE_SIZE = 10;

/** From the contract's description of `AdminStatusInput`. */
export const ADMIN_STATUS_DETAILS_MAX = 2000;

/** ASSUMED: the wording. The contract takes free text, up to 200 characters. */
export const SUSPENSION_REASONS = [
    "Expired certification",
    "Security concern",
    "Policy violation",
    "Under investigation",
    "Extended leave",
    "Other",
] as const;

/** ASSUMED: the wording, as above. */
export const DEACTIVATION_REASONS = [
    "Expired certification",
    "Left the organisation",
    "Role no longer needed",
    "Security concern",
    "Policy violation",
    "Other",
] as const;

/** The refusals Add Admin and Edit Admin show beside their field. */
export const ADMIN_REFUSALS = {
    EMAIL_IN_USE: {
        field: "email",
        message: "An admin already uses this email",
    },
    INVALID_EMAIL: {
        field: "email",
        message: "Enter an email address like name@example.com",
    },
    ROLE_NOT_FOUND: {
        field: "roleId",
        message: "This role no longer exists. Choose another.",
    },
    INVALID_ROLE: {
        field: "roleId",
        message: "This role cannot be used here. Choose another.",
    },
    ROLE_INACTIVE: {
        field: "roleId",
        message: "This role is inactive. Activate it or choose another.",
    },
} as const;

/** The values a status action depends on. */
export const sameStatus = (a: PlatformAdminDetail, b: PlatformAdminDetail) =>
    a.admin.status === b.admin.status &&
    a.scheduledStatus?.status === b.scheduledStatus?.status &&
    a.scheduledStatus?.createdAt === b.scheduledStatus?.createdAt;

/** The values an invitation action depends on. */
export const sameInvitation = (
    a: PlatformAdminDetail,
    b: PlatformAdminDetail,
) =>
    a.admin.status === b.admin.status &&
    a.invitation?.id === b.invitation?.id &&
    (a.invitation?.expiresAt ?? null) === (b.invitation?.expiresAt ?? null);

/** The values Edit Admin can change. */
export const sameAccount = (
    { admin: a }: PlatformAdminDetail,
    { admin: b }: PlatformAdminDetail,
) =>
    (a.fullName ?? null) === (b.fullName ?? null) &&
    (a.roleId ?? null) === (b.roleId ?? null);

export const scheduledWord = (status: "SUSPENDED" | "DEACTIVATED") =>
    status === "SUSPENDED" ? "Suspension" : "Deactivation";

const DONE: Record<AdminStatusChange, [title: string, text: string]> = {
    ACTIVE: [
        "Admin reactivated successfully",
        "The admin can access the CareConnect platform again.",
    ],
    SUSPENDED: [
        "Admin suspended successfully",
        "The admin’s access to the CareConnect platform has been temporarily restricted.",
    ],
    DEACTIVATED: [
        "Admin deactivated successfully",
        "The admin’s access has been permanently revoked. Their account history remains available for audit purposes.",
    ],
};

/** What to say after asking for `asked`. It follows what the API answered. */
export function statusMessage(
    now: PlatformAdminDetail,
    asked: AdminStatusChange,
): [title: string, text: string] {
    if (now.admin.status === asked) return DONE[asked];
    const change = now.scheduledStatus;
    if (change?.status === asked)
        return [
            `${scheduledWord(change.status)} scheduled`,
            `${adminName(now.admin)} keeps their access until ${change.effectiveDate ? formatDate(change.effectiveDate) : "it takes effect"}.`,
        ];
    return ["Admin updated", "The page shows the newest record."];
}
