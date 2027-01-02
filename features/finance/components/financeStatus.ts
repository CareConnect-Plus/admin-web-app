import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    CollectionStatus,
    DeductionStatus,
    DisputeSource,
    EarningStatus,
    FailureReason,
    Frequency,
    InvoiceStatus,
    MandateStatus,
    PaidStatus,
    PayBandStatus,
    PayoutStatus,
    SkipReason,
} from "@/features/finance/types";

/*
 * Each finance status's words and docs/design.md tone: paid is success,
 * waiting is warning, failed is danger. A status always carries its label,
 * never colour alone.
 */

export const EARNING_STATUS: Record<EarningStatus, StatusStyle> = {
    SETTLED: { label: "Settled", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    FAILED: { label: "Failed", tone: "danger" },
    DISPUTED: { label: "Disputed", tone: "warning" },
};

/** Why a visit does not qualify for pay. */
export const FAILURE_REASON: Record<FailureReason, string> = {
    PATIENT_NOT_CONFIRMED: "The patient did not confirm the visit",
    NOT_STARTED: "The visit was not started",
    NO_CARE_TIME: "No care time was recorded",
    REJECTED_BY_ADMIN: "Rejected by an admin",
};

export const DISPUTE_SOURCE: Record<DisputeSource, string> = {
    ADMIN_HOLD: "Held by an admin",
    CARER_DISPUTE: "Raised by the carer",
};

export const PAYOUT_STATUS: Record<PayoutStatus, StatusStyle> = {
    PENDING: { label: "Pending", tone: "warning" },
    PROCESSED: { label: "Processed", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
};

/** Why a payout run left a carer out. */
export const SKIP_REASON: Record<SkipReason, string> = {
    NO_BANK_ACCOUNT: "No bank account yet",
};

export const MANDATE_STATUS: Record<MandateStatus, StatusStyle> = {
    PENDING: { label: "Pending", tone: "warning" },
    ACTIVE: { label: "Active", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const COLLECTION_STATUS: Record<CollectionStatus, StatusStyle> = {
    PENDING: { label: "Pending", tone: "warning" },
    SUCCESSFUL: { label: "Successful", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
    MOVED_TO_INVOICE: { label: "Moved to invoice", tone: "info" },
};

export const INVOICE_STATUS: Record<InvoiceStatus, StatusStyle> = {
    DRAFT: { label: "Draft", tone: "neutral" },
    SENT: { label: "Sent", tone: "info" },
    PAID: { label: "Paid", tone: "success" },
    OVERDUE: { label: "Overdue", tone: "danger" },
};

export const PAY_BAND_STATUS: Record<PayBandStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const DEDUCTION_STATUS: Record<DeductionStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

/** On the revenue and the earnings report alike. */
export const PAID_STATUS: Record<PaidStatus, StatusStyle> = {
    PAID: { label: "Paid", tone: "success" },
    PARTLY_PAID: { label: "Partly paid", tone: "warning" },
    UNPAID: { label: "Unpaid", tone: "neutral" },
};

export const FREQUENCY: Record<Frequency, string> = {
    WEEKLY: "Weekly",
    MONTHLY: "Monthly",
};
