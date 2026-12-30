import type { BadgeTone } from "@/components/ui/badge";
import type {
    AnnouncementStatus,
    Audience,
    Delivery,
} from "@/features/announcements/types";

/*
 * Tones follow docs/design.md (Tone meanings): the Figma's orange Scheduled is
 * `info`, as on billing rates.
 */
export const ANNOUNCEMENT_STATUS: Record<
    AnnouncementStatus,
    { label: string; tone: BadgeTone }
> = {
    DRAFT: { label: "Draft", tone: "neutral" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    SENT: { label: "Sent", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const DELIVERY_LABELS: Record<Delivery, string> = {
    IN_APP: "In-App",
    EMAIL: "Email",
    BOTH: "In-App & Email",
};

export const AUDIENCE_LABELS: Record<Audience, string> = {
    ALL: "All Tenants",
    PLANS: "Specific Plans",
    TENANTS: "Specific Tenants",
};

export const optionsOf = <Key extends string>(labels: Record<Key, string>) =>
    (Object.entries(labels) as [Key, string][]).map(([value, label]) => ({
        value,
        label,
    }));
