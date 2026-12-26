import { MessageCircleMoreIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type { SafeguardingStatus } from "@/features/communication/stubs/safeguarding";

/*
 * Safeguarding status words and docs/design.md tones (spec 0015), as on
 * incidents: open is neutral, under review is a warning, resolved is done.
 */
export const SAFEGUARDING_STATUS: Record<SafeguardingStatus, StatusStyle> = {
    OPEN: { label: "Open", tone: "neutral" },
    UNDER_REVIEW: { label: "Under review", tone: "warning" },
    RESOLVED: { label: "Resolved", tone: "success" },
};

/** The detail's "Review progress". */
export const REVIEW_PROGRESS: Record<SafeguardingStatus, string> = {
    OPEN: "Not started",
    UNDER_REVIEW: "Under review",
    RESOLVED: "Resolved",
};

/** "Communication > Safeguarding logs > <page>", as on the Figma detail. */
export function safeguardingBreadcrumb(page: string): BreadcrumbItem[] {
    return [
        {
            label: "Communication",
            href: "/communication",
            icon: MessageCircleMoreIcon,
        },
        { label: "Safeguarding logs", href: "/communication/safeguarding" },
        { label: page },
    ];
}
