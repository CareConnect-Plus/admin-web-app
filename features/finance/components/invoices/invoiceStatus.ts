import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { InvoiceStatus } from "@/features/finance/stubs/invoices";

/** docs/design.md tones: paid success, sent in progress (info), overdue danger, draft neutral. */
export const INVOICE_STATUS: Record<InvoiceStatus, StatusStyle> = {
    PAID: { label: "Paid", tone: "success" },
    DRAFT: { label: "Draft", tone: "neutral" },
    SENT: { label: "Sent", tone: "info" },
    OVERDUE: { label: "Overdue", tone: "danger" },
};
