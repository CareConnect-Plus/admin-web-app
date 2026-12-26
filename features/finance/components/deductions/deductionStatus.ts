import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { DeductionStatus } from "@/features/finance/stubs/deductions";

/** docs/design.md tones: scheduled is upcoming (info), draft and archived neutral. */
export const DEDUCTION_STATUS: Record<DeductionStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    DRAFT: { label: "Draft", tone: "neutral" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};
