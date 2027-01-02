import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    Certificate,
    Competency,
    PayoutFrequency,
    StaffStatus,
    StaffTypeStatus,
} from "@/features/staff/types";

/*
 * Status words and tones (spec 0012). Tones follow docs/design.md, not the
 * Figma swatches: suspended is danger, deactivated (an inactive account) is
 * neutral, invited (waiting on the person) is info.
 */

export const STAFF_STATUS: Record<StaffStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    PENDING_VERIFICATION: { label: "Pending Verification", tone: "warning" },
    INVITED: { label: "Invited", tone: "info" },
    SUSPENDED: { label: "Suspended", tone: "danger" },
    DEACTIVATED: { label: "Deactivated", tone: "neutral" },
};

export const COMPETENCY_STATUS: Record<Competency["status"], StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    EXPIRED: { label: "Expired", tone: "danger" },
    EXPIRING_SOON: { label: "Expiring Soon", tone: "warning" },
};

export const REVIEW_STATUS: Record<
    NonNullable<Certificate["reviewStatus"]>,
    StatusStyle
> = {
    PENDING_REVIEW: { label: "Pending review", tone: "warning" },
    APPROVED: { label: "Approved", tone: "success" },
    REJECTED: { label: "Rejected", tone: "danger" },
};

export const STAFF_TYPE_STATUS: Record<StaffTypeStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const FREQUENCY_LABEL: Record<PayoutFrequency, string> = {
    DAILY: "Daily",
    WEEKLY: "Weekly",
    MONTHLY: "Monthly",
};
