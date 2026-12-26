import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    ConnectionStatus,
    ConsentStatus,
} from "@/features/clinical/stubs/devices";
import type { EmarStatus, BarcodeStatus } from "@/features/clinical/stubs/emar";
import type { EwsAlertStatus } from "@/features/clinical/stubs/ews";
import type {
    IncidentSeverity,
    IncidentStatus,
} from "@/features/clinical/stubs/incidents";
import type { ReviewStatus } from "@/features/clinical/stubs/reviews";

/*
 * Each clinical status's words and docs/design.md tone. Status always
 * carries its label, never colour alone.
 */

export const INCIDENT_STATUS: Record<IncidentStatus, StatusStyle> = {
    OPEN: { label: "Open", tone: "neutral" },
    UNDER_REVIEW: { label: "Under review", tone: "warning" },
    RESOLVED: { label: "Resolved", tone: "success" },
};

export const INCIDENT_SEVERITY: Record<IncidentSeverity, StatusStyle> = {
    HIGH: { label: "High", tone: "danger" },
    MEDIUM: { label: "Medium", tone: "warning" },
    LOW: { label: "Low", tone: "info" },
};

export const EWS_STATUS: Record<EwsAlertStatus, StatusStyle> = {
    WITHIN: { label: "Within threshold", tone: "success" },
    BREACH: { label: "Threshold breach", tone: "danger" },
    DATA_GAP: { label: "Data gap", tone: "warning" },
};

export const EMAR_STATUS: Record<EmarStatus, StatusStyle> = {
    ADMINISTERED: { label: "Administered", tone: "success" },
    MISSED: { label: "Missed", tone: "danger" },
    BLOCKED: { label: "Blocked", tone: "danger" },
    PENDING: { label: "Pending", tone: "warning" },
};

/** The barcode scan as words, for the table and the verification card. */
export const BARCODE_LABEL: Record<BarcodeStatus, string> = {
    VERIFIED: "Verified",
    NOT_VERIFIED: "Not verified",
    NONE: "No scan recorded",
    PENDING: "Pending",
};

export const CONNECTION_STATUS: Record<ConnectionStatus, StatusStyle> = {
    CONNECTED: { label: "Connected", tone: "success" },
    DISCONNECTED: { label: "Disconnected", tone: "danger" },
};

export const CONSENT_STATUS: Record<ConsentStatus, StatusStyle> = {
    GRANTED: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
};

export const REVIEW_STATUS: Record<ReviewStatus, StatusStyle> = {
    UPCOMING: { label: "Upcoming", tone: "neutral" },
    DUE_SOON: { label: "Due soon", tone: "warning" },
    OVERDUE: { label: "Overdue", tone: "danger" },
    COMPLETED: { label: "Completed", tone: "success" },
};
