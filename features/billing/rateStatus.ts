import type { BadgeTone } from "@/components/ui/badge";
import type { RateStatus } from "@/features/billing/types";

/*
 * Tones follow docs/design.md (Tone meanings): the Figma's blue Scheduled is
 * `info`, and its orange Superseded is `neutral`, as on pay bands.
 */
export const RATE_STATUS: Record<
    RateStatus,
    { label: string; tone: BadgeTone }
> = {
    ACTIVE: { label: "Active", tone: "success" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    SUPERSEDED: { label: "Superseded", tone: "neutral" },
};
