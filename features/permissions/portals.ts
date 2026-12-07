import type { Portal } from "@/lib/api/types";

/** Display names for each portal (spec 0004). */
export const PORTAL_LABELS: Record<Portal, string> = {
    PLATFORM: "Platform",
    TENANT: "Tenant",
};
