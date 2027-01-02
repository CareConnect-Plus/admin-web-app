"use client";

import { Badge } from "@/components/ui/badge";
import { clinicalStyle } from "@/features/clinical/components/ClinicalBits";
import { REPORT_SCOPES } from "@/features/compliance/complianceLabels";
import type { ReportScope } from "@/features/compliance/types";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import { humanizeEnum } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A status in the drawer, drawn without its dot as in the Figma. */
export function PlainBadge<Key extends string>({
    styles,
    value,
}: {
    styles: Record<Key, StatusStyle>;
    value: string | null;
}) {
    const { label, tone } = clinicalStyle(styles, value);
    return (
        <Badge tone={tone} size="sm" dot={false}>
            {label}
        </Badge>
    );
}

const NEUTRAL_CHIP = "bg-neutral-tint text-neutral";
const SCOPE_CHIP_CLASS: Record<ReportScope, string> = {
    CONSENT_EVENTS: NEUTRAL_CHIP,
    DATA_ACCESS_LOG: "bg-info-tint text-info",
    INCIDENT_LOG: "bg-brand-tint text-primary",
};

const isKnownScope = (scope: string): scope is ReportScope =>
    Object.hasOwn(REPORT_SCOPES, scope);

/**
 * A report scope as the Figma log draws it: a borderless tinted pill. One this
 * app does not know still reads well, in a neutral pill.
 */
export function ScopeChip({ scope }: { scope: string }) {
    const known = isKnownScope(scope);
    return (
        <span
            className={cn(
                "inline-flex h-5.5 shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap",
                known ? SCOPE_CHIP_CLASS[scope] : NEUTRAL_CHIP,
            )}
        >
            {known ? REPORT_SCOPES[scope].chip : humanizeEnum(scope)}
        </span>
    );
}
