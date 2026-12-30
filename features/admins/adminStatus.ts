import type { BadgeTone } from "@/components/ui/badge";
import type {
    PlatformAdmin,
    PlatformAdminStatus,
} from "@/features/admins/types";

/*
 * Status words and tones (spec 0028). Tones follow docs/design.md, as on
 * Staff Management: suspended is danger and deactivated is neutral, the other
 * way round from the Figma swatches.
 */
export const ADMIN_STATUS: Record<
    PlatformAdminStatus,
    { label: string; tone: BadgeTone }
> = {
    ACTIVE: { label: "Active", tone: "success" },
    INVITED: { label: "Pending Invitation", tone: "warning" },
    SUSPENDED: { label: "Suspended", tone: "danger" },
    DEACTIVATED: { label: "Deactivated", tone: "neutral" },
};

/** Both names are nullable in the contract. */
export const adminName = (admin: Pick<PlatformAdmin, "fullName" | "email">) =>
    admin.fullName ?? admin.email ?? "Unnamed admin";
