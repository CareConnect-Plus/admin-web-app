import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { PayoutStatus } from "@/features/finance/stubs/payouts";

/** docs/design.md tones. Disputed is warning: design.md has no orange tone. */
export const PAYOUT_STATUS: Record<PayoutStatus, StatusStyle> = {
    PROCESSED: { label: "Processed", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    FAILED: { label: "Failed", tone: "danger" },
    DISPUTED: { label: "Disputed", tone: "warning" },
};
