/*
 * STUB: the platform's regulatory defaults until the endpoints exist (spec
 * 0018). Shapes follow the Figma Regulatory & Compliance frames; replace this
 * module with the settings query.
 */

export type ConsentWithdrawalAction =
    "IMMEDIATE_ANONYMIZATION" | "SCHEDULED_DELETION";
export type ExportFormat = "CSV" | "PDF";
export type RetentionKey =
    "patientData" | "visitRecords" | "auditLogs" | "financialRecords";

export type ResidencyConfirmation = {
    region: string;
    /** ISO date and time. */
    verifiedAt: string;
    /** The admin's full name. */
    verifiedBy: string;
};

export type RegulatorySettings = {
    /** Null until an admin confirms where the data is hosted. */
    residency: ResidencyConfirmation | null;
    /** In years. */
    retention: Record<RetentionKey, number>;
    withdrawalAction: ConsentWithdrawalAction | null;
    /** In days. Null unless the action is SCHEDULED_DELETION. */
    coolingOffDays: number | null;
    exportFormats: ExportFormat[];
};

export const RETENTION_LABELS: Record<RetentionKey, string> = {
    patientData: "Patient Data",
    visitRecords: "Visit Records",
    auditLogs: "Audit Logs",
    financialRecords: "Financial Records",
};

export const RETENTION_KEYS = Object.keys(RETENTION_LABELS) as RetentionKey[];

export const WITHDRAWAL_ACTIONS: Record<
    ConsentWithdrawalAction,
    { label: string; description: string }
> = {
    IMMEDIATE_ANONYMIZATION: {
        label: "Immediate Anonymization",
        description:
            "Replaces PII with irreversible tokens immediately while retaining anonymized statistical records.",
    },
    SCHEDULED_DELETION: {
        label: "Scheduled Deletion",
        description:
            "Marks records for permanent purge after a configurable cooling-off window.",
    },
};

export const WITHDRAWAL_ACTION_KEYS = Object.keys(
    WITHDRAWAL_ACTIONS,
) as ConsentWithdrawalAction[];

export const EXPORT_FORMATS: readonly ExportFormat[] = ["CSV", "PDF"];

// STUB: the only region the confirmation covers; the API should return it.
export const HOSTING_REGION = "Nigeria";

// STUB: the Figma's first frame, before anything is confirmed.
export const REGULATORY_SETTINGS_STUB: RegulatorySettings = {
    residency: null,
    retention: {
        patientData: 5,
        visitRecords: 3,
        auditLogs: 2,
        financialRecords: 7,
    },
    withdrawalAction: null,
    coolingOffDays: null,
    exportFormats: [],
};
