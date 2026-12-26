import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { PayBandStatus } from "@/features/finance/stubs/payBands";

/** docs/design.md tones: active success, archived neutral. */
export const PAY_BAND_STATUS: Record<PayBandStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};
