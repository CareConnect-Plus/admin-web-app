import type {
    ConsentEvent,
    ConsentMethod,
    ConsentRow,
    ConsentStatus,
    PatientCareStatus,
    ReportFormat,
    ReportRun,
    ReportScope,
} from "@/features/compliance/types";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import { period } from "@/features/finance/components/FinanceKit";
import { wordOf } from "@/features/patients/patientLabels";
import { formatDateTime } from "@/lib/format";

/*
 * Words and tones (spec 0013). Tones follow docs/design.md: a withdrawn consent
 * is revoked, so danger; a discharged patient is inactive, so neutral.
 */

/** The consent codes the filter offers. The API has no list of them. */
export const CONSENT_TYPES = {
    CARE: "Care Consent", // ASSUMED: code
    NDPR_DATA_SHARING: "NDPR Data Sharing Consent", // ASSUMED: code
    DEVICE_DATA_INTEGRATION: "Device/Data Integration",
} as const;
export type ConsentCode = keyof typeof CONSENT_TYPES;
export const CONSENT_CODES = Object.keys(CONSENT_TYPES) as ConsentCode[];

export const CONSENT_METHODS: Record<ConsentMethod, string> = {
    DIGITAL: "Digital",
    IN_PERSON: "In-person",
};
export const CONSENT_METHOD_KEYS = Object.keys(
    CONSENT_METHODS,
) as ConsentMethod[];

/** What happened. Not the same as the consent's status now. */
export const CONSENT_EVENT: Record<ConsentEvent, StatusStyle> = {
    GRANTED: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
};

export const CONSENT_STATUS: Record<ConsentStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
    PENDING_REVIEW: { label: "Pending review", tone: "warning" },
};

export const PATIENT_CARE_STATUS: Record<PatientCareStatus, StatusStyle> = {
    CARE_ACTIVE: { label: "Active", tone: "success" },
    DISCHARGED: { label: "Discharged", tone: "neutral" },
};

/** Categories, not statuses: they copy the Figma colours. */
export const REPORT_FORMAT_STYLE: Record<ReportFormat, StatusStyle> = {
    PDF: { label: "PDF", tone: "danger" },
    CSV: { label: "CSV", tone: "warning" },
};
export const REPORT_FORMATS: readonly ReportFormat[] = ["CSV", "PDF"];

/** The scope cards: title and description from the Figma. */
export const REPORT_SCOPES: Record<
    ReportScope,
    { label: string; chip: string; description: string }
> = {
    CONSENT_EVENTS: {
        label: "Consent Events",
        chip: "Consent Events",
        description:
            "All immutable grants, withdrawals, methods & signatories.",
    },
    DATA_ACCESS_LOG: {
        label: "Data Access Log by Role",
        chip: "Data Access by Role",
        description: "RBAC access audit across roles.",
    },
    INCIDENT_LOG: {
        label: "Incident Log",
        chip: "Incident Log",
        description:
            "Clinical safety, safeguarding & data security incident records.",
    },
};

/** The API's own words, else the app's for its code, else the code. */
export const consentType = ({
    category,
    code,
}: Pick<ConsentRow, "category" | "code">) =>
    category || wordOf(CONSENT_TYPES, code) || NOT_RECORDED;

export const consentMethod = (method: string | null) =>
    wordOf(CONSENT_METHODS, method) || NOT_RECORDED;

/** A row's Download button, without whatever the API left out. */
export const downloadLabel = ({
    format,
    periodStart,
    periodEnd,
    generatedAt,
}: ReportRun) =>
    [
        format ? `Download ${format} report` : "Download report",
        (periodStart || periodEnd) && period(periodStart, periodEnd),
        generatedAt && `generated ${formatDateTime(generatedAt)}`,
    ]
        .filter(Boolean)
        .join(", ");
