import type {
    BarcodeStatus,
    ConnectionStatus,
    DoseStatus,
    EwsParameter,
    EwsStatus,
    IncidentSeverity,
    IncidentStatus,
    ReviewCycle,
    ReviewStatus,
} from "@/features/clinical/types";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";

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
    CRITICAL: { label: "Critical", tone: "danger" },
    HIGH: { label: "High", tone: "danger" },
    MEDIUM: { label: "Medium", tone: "warning" },
    LOW: { label: "Low", tone: "info" },
};

export const EWS_STATUS: Record<EwsStatus, StatusStyle> = {
    WITHIN_THRESHOLD: { label: "Within threshold", tone: "success" },
    THRESHOLD_BREACH: { label: "Threshold breach", tone: "danger" },
    DATA_GAP: { label: "Data gap", tone: "warning" },
};

export const EWS_PARAMETER: Record<EwsParameter, string> = {
    RESPIRATORY_RATE: "Respiratory rate",
    SPO2: "Oxygen saturation",
    SUPPLEMENTAL_OXYGEN: "Supplemental oxygen",
    BLOOD_PRESSURE: "Blood pressure",
    HEART_RATE: "Heart rate",
    CONSCIOUSNESS: "Consciousness",
    TEMPERATURE: "Temperature",
};

export const EMAR_STATUS: Record<DoseStatus, StatusStyle> = {
    ADMINISTERED: { label: "Administered", tone: "success" },
    MISSED: { label: "Missed", tone: "danger" },
    BLOCKED: { label: "Blocked", tone: "danger" },
    PENDING: { label: "Pending", tone: "warning" },
};

/** The barcode scan, for the table and the verification card. */
export const BARCODE_STATUS: Record<BarcodeStatus, StatusStyle> = {
    VERIFIED: { label: "Verified", tone: "success" },
    NOT_VERIFIED: { label: "Not verified", tone: "warning" },
    PENDING: { label: "Pending", tone: "warning" },
};
export const NO_SCAN = "No scan recorded";

export const CONNECTION_STATUS: Record<ConnectionStatus, StatusStyle> = {
    CONNECTED: { label: "Connected", tone: "success" },
    INACTIVE: { label: "Inactive", tone: "danger" },
    NEVER_CONNECTED: { label: "Never connected", tone: "neutral" },
    UNLINKED: { label: "Unlinked", tone: "neutral" },
};

export const REVIEW_STATUS: Record<ReviewStatus, StatusStyle> = {
    UPCOMING: { label: "Upcoming", tone: "neutral" },
    DUE_SOON: { label: "Due soon", tone: "warning" },
    OVERDUE: { label: "Overdue", tone: "danger" },
    COMPLETED: { label: "Completed", tone: "success" },
};

export const REVIEW_CYCLE: Record<ReviewCycle, string> = {
    TWO_WEEK: "2-week",
    MONTHLY: "Monthly",
    QUARTERLY: "Quarterly",
    ANNUALLY: "Annually",
};
