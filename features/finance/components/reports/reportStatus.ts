import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    PayoutState,
    RevenueStatus,
} from "@/features/finance/stubs/reports";

export const REVENUE_STATUS: Record<RevenueStatus, StatusStyle> = {
    FULLY_COLLECTED: { label: "Fully collected", tone: "success" },
    PARTIAL_RETRY: { label: "Partial / Retry", tone: "warning" },
    PARTIAL_SCHEDULED: { label: "Partial / Scheduled", tone: "warning" },
    MANUAL_INVOICE: { label: "Manual invoice", tone: "danger" },
};

export const PAYOUT_STATE: Record<PayoutState, StatusStyle> = {
    PAID: { label: "Paid", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    ON_HOLD: { label: "On hold", tone: "danger" },
};

/** A mandate's success rate: all good, mostly good, or failing often. */
export function successRateTone(rate: number): StatusStyle["tone"] {
    if (rate >= 1) return "success";
    if (rate >= 0.75) return "warning";
    return "danger";
}
