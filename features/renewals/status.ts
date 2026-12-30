import type { BadgeTone } from "@/components/ui/badge";
import type {
    PaymentStatus,
    RenewalMethod,
    SubscriptionStatus,
} from "@/features/renewals/types";

type StatusView = { label: string; tone: BadgeTone };

/*
 * Tones follow docs/design.md (Tone meanings). The kit has no orange tone, so
 * the Figma's orange Grace period is `warning`, and its orange Overdue is
 * `danger` like the other Overdue badges.
 */

export const PAYMENT_STATUS: Record<PaymentStatus, StatusView> = {
    PAID: { label: "Paid", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    OVERDUE: { label: "Overdue", tone: "danger" },
    NOT_SET: { label: "Not set", tone: "neutral" },
};

export const SUBSCRIPTION_STATUS: Record<SubscriptionStatus, StatusView> = {
    ACTIVE: { label: "Active", tone: "success" },
    EXPIRING_SOON: { label: "Expiring soon", tone: "warning" },
    GRACE_PERIOD: { label: "Grace period", tone: "warning" },
    EXPIRED: { label: "Expired", tone: "danger" },
    SUSPENDED: { label: "Suspended", tone: "danger" },
    DEACTIVATED: { label: "Deactivated", tone: "neutral" },
    NOT_SET: { label: "Not set", tone: "neutral" },
};

export const RENEWAL_METHOD_LABEL: Record<RenewalMethod, string> = {
    AUTO: "Auto-renew",
    MANUAL: "Manual",
};
