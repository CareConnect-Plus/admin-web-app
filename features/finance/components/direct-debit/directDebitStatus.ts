import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    CollectionStatus,
    MandateStatus,
} from "@/features/finance/stubs/directDebit";

/** docs/design.md tones; status always carries its label. */
export const MANDATE_STATUS: Record<MandateStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const COLLECTION_STATUS: Record<CollectionStatus, StatusStyle> = {
    SUCCESSFUL: { label: "Successful", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
    PENDING: { label: "Pending", tone: "warning" },
    INVOICED: { label: "Moved to invoice", tone: "info" },
};
