import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { VisitStatus } from "@/features/visits/stubs/visits";

/** Each visit status's words and tone (spec 0017). */
export const VISIT_STATUS: Record<VisitStatus, StatusStyle> = {
    UPCOMING: { label: "Upcoming", tone: "neutral" },
    ACTIVE: { label: "Active", tone: "info" },
    COMPLETED: { label: "Completed", tone: "success" },
    MISSED: { label: "Missed", tone: "warning" },
    CANCELED: { label: "Canceled", tone: "danger" },
    OVERDUE: { label: "Overdue", tone: "warning" },
};
