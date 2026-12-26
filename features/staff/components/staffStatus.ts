import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    CertificateStatus,
    CompetencyStatus,
    StaffStatus,
} from "@/features/staff/stubs/staff";
import type { StaffTypeStatus } from "@/features/staff/stubs/staffTypes";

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

export const STAFF_STATUS_KEYS = Object.keys(STAFF_STATUS) as StaffStatus[];

export const COMPETENCY_STATUS: Record<CompetencyStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    EXPIRED: { label: "Expired", tone: "danger" },
    EXPIRING_SOON: { label: "Expiring Soon", tone: "warning" },
};

export const CERTIFICATE_STATUS: Record<CertificateStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    EXPIRED: { label: "Expired", tone: "danger" },
};

export const STAFF_TYPE_STATUS: Record<StaffTypeStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const RATE_STATUS: Record<"ACTIVE" | "SUPERSEDED", StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    SUPERSEDED: { label: "Superseded", tone: "neutral" },
};
