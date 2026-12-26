import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    ConsentEventStatus,
    PatientCareStatus,
} from "@/features/compliance/stubs/consent";
import type {
    ReportFormat,
    ReportScope,
} from "@/features/compliance/stubs/reports";
import { REPORT_SCOPES } from "@/features/compliance/stubs/reports";
import { cn } from "@/lib/utils";

/*
 * Status words and tones (spec 0013). Tones follow docs/design.md: a
 * withdrawn consent is revoked, so danger; a discharged patient is inactive,
 * so neutral.
 */

export const CONSENT_EVENT_STATUS: Record<ConsentEventStatus, StatusStyle> = {
    GRANTED: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
};

/** The drawer's "Consent status": the Figma shows Active for a grant. */
export const CONSENT_STATUS: Record<ConsentEventStatus, StatusStyle> = {
    GRANTED: { label: "Active", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
};

export const PATIENT_CARE_STATUS: Record<PatientCareStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    DISCHARGED: { label: "Discharged", tone: "neutral" },
};

/** Categories, not statuses: they copy the Figma colours (spec 0013). */
export const REPORT_FORMAT_STYLE: Record<ReportFormat, StatusStyle> = {
    PDF: { label: "PDF", tone: "danger" },
    CSV: { label: "CSV", tone: "warning" },
};

const SCOPE_CHIP_CLASS: Record<ReportScope, string> = {
    CONSENT_EVENTS: "bg-neutral-tint text-neutral",
    DATA_ACCESS: "bg-info-tint text-info",
    INCIDENT_LOG: "bg-brand-tint text-primary",
};

/** A report scope as the Figma log draws it: a borderless tinted pill. */
export function ScopeChip({ scope }: { scope: ReportScope }) {
    return (
        <span
            className={cn(
                "inline-flex h-5.5 shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap",
                SCOPE_CHIP_CLASS[scope],
            )}
        >
            {REPORT_SCOPES[scope].chip}
        </span>
    );
}
