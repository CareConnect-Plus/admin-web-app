import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { SettlementStatus } from "@/features/finance/stubs/settlements";

/*
 * Tones follow docs/design.md: settled is paid (success), pending is waiting
 * (warning), failed is danger. A dispute puts the payout on hold, which is
 * also waiting on someone, so it shares the warning tone; the label tells
 * them apart.
 */
export const SETTLEMENT_STATUS: Record<SettlementStatus, StatusStyle> = {
    SETTLED: { label: "Settled", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    FAILED: { label: "Failed", tone: "danger" },
    DISPUTED: { label: "Disputed", tone: "warning" },
};
