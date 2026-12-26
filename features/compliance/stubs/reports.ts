/*
 * STUB: the NDPR report generation audit log until the compliance endpoints
 * exist (spec 0013). Shapes follow the Figma NDPR Audit Reporting frames;
 * replace this module with the report queries.
 */

export type ReportScope = "CONSENT_EVENTS" | "DATA_ACCESS" | "INCIDENT_LOG";
export type ReportFormat = "CSV" | "PDF";

export type GeneratedReport = {
    id: string;
    /** ISO date and time. */
    generatedAt: string;
    /** The admin's email. */
    generatedBy: string;
    /** In the REPORT_SCOPES order. */
    scopes: ReportScope[];
    /** ISO dates, YYYY-MM-DD. */
    from: string;
    to: string;
    format: ReportFormat;
};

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
    DATA_ACCESS: {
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

export const REPORT_SCOPE_KEYS = Object.keys(REPORT_SCOPES) as ReportScope[];
export const REPORT_FORMATS: readonly ReportFormat[] = ["CSV", "PDF"];

// STUB: the two entries in the Figma log, newest first.
export const GENERATED_REPORTS_STUB: GeneratedReport[] = [
    {
        id: "rep-002",
        generatedAt: "2026-12-11T16:05:00+01:00",
        generatedBy: "admin@tenant.com",
        scopes: ["CONSENT_EVENTS", "DATA_ACCESS", "INCIDENT_LOG"],
        from: "2026-11-01",
        to: "2026-12-11",
        format: "PDF",
    },
    {
        id: "rep-001",
        generatedAt: "2026-12-11T13:20:00+01:00",
        generatedBy: "admin@tenant.com",
        scopes: ["CONSENT_EVENTS", "INCIDENT_LOG"],
        from: "2026-11-01",
        to: "2026-12-11",
        format: "CSV",
    },
];
