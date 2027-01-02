import type * as React from "react";
import Link from "next/link";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    PLAN_FEATURES,
    PLAN_TAG_ORDER,
    type FeatureTone,
} from "@/features/plans/features";
import { planTitle } from "@/features/plans/planTitle";
import { LAST_ACTIVE } from "@/features/plans/safety";
import type { Plan } from "@/features/plans/types";
import { Can } from "@/features/permissions/components/Can";
import { formatNumber, formatPrice, humanizeEnum } from "@/lib/format";
import { cn } from "@/lib/utils";

const TAG_CLASS: Record<FeatureTone, string> = {
    neutral: "border-neutral-border bg-neutral-tint text-neutral",
    orange: "border-tag-orange-border bg-tag-orange-tint text-tag-orange",
    blue: "border-tag-blue-border bg-tag-blue-tint text-tag-blue",
    teal: "border-info-border bg-info-tint text-info",
};

// The API may send an empty value as null, or leave it out.
const limitText = (value: number | null | undefined) =>
    value == null ? "No limit" : formatNumber(value);

/** The tags to show, known features first in the Figma's order. */
function tagsOf(features: readonly string[]) {
    const known = PLAN_TAG_ORDER.flatMap(key => {
        const feature = PLAN_FEATURES.find(f => f.key === key);
        return feature && features.includes(key) ? [feature] : [];
    });
    // A feature the backend adds later still shows, as a grey tag.
    const others = features
        .filter(key => !PLAN_FEATURES.some(f => f.key === key))
        .map(key => ({
            key,
            tag: humanizeEnum(key),
            tone: "neutral" as const,
        }));
    return [...known, ...others];
}

/**
 * One subscription plan: price, limits, features, and Edit with Archive or
 * Restore for admins who may change plans (Figma node 4604:117566).
 */
export function PlanCard({
    plan,
    lastActive,
    onEdit,
    onToggleStatus,
}: {
    plan: Plan;
    /** The only active plan left, which cannot be archived. */
    lastActive: boolean;
    onEdit: () => void;
    onToggleStatus: () => void;
}) {
    const title = planTitle(plan.name);
    const active = plan.status === "ACTIVE";
    const tags = tagsOf(plan.features);
    const toggleLabel = active ? "Archive Plan" : "Restore Plan";

    const toggle = (
        <Button
            variant="secondary"
            size="sm"
            className="font-semibold"
            aria-label={`${toggleLabel}, ${title}`}
            onClick={onToggleStatus}
        >
            {toggleLabel}
        </Button>
    );

    return (
        // Paddings beside a border are 1px short, since the Figma's include it.
        <article
            aria-label={title}
            className="border-border bg-card flex h-full flex-col overflow-hidden rounded-2xl border shadow-xs"
        >
            <div className="flex flex-1 flex-col gap-8 px-5.75 pt-7.75 pb-10">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-foreground min-w-0 flex-1 text-xl leading-6.5 font-semibold break-words">
                            {title}
                        </h2>
                        <Badge
                            tone={active ? "success" : "neutral"}
                            className="border-transparent px-2.5 text-sm font-semibold"
                        >
                            {active ? "Active" : "Archived"}
                        </Badge>
                    </div>
                    <PlanPrice
                        monthly={plan.monthlyFee}
                        annual={plan.annualFee}
                    />
                </div>
                <div className="text-muted-foreground flex flex-col gap-4 text-base leading-5.25">
                    <ul className="flex flex-col gap-4">
                        <Limit label="Max active patients">
                            {limitText(plan.maxPatients)}
                        </Limit>
                        <Limit label="Max active carers">
                            {limitText(plan.maxCarers)}
                        </Limit>
                        <Limit label="Visit duration cap">
                            {plan.visitHoursCap == null
                                ? "No limit"
                                : `${formatNumber(plan.visitHoursCap)} ${plan.visitHoursCap === 1 ? "hr" : "hrs"} / visit`}
                        </Limit>
                        <Limit label="Assigned tenants">
                            {formatNumber(plan.assignedTenants)}
                        </Limit>
                    </ul>
                    <div className="flex flex-col gap-3">
                        <p>Features Included</p>
                        {tags.length > 0 ? (
                            <ul className="flex flex-wrap gap-3">
                                {tags.map(({ key, tag, tone }) => (
                                    <li
                                        key={key}
                                        className={cn(
                                            "flex h-5.5 items-center rounded-full border px-2.25 text-sm font-semibold whitespace-nowrap",
                                            TAG_CLASS[tone],
                                        )}
                                    >
                                        {tag}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm leading-5.5">None</p>
                        )}
                    </div>
                </div>
            </div>
            <Can permission="SUBSCRIPTION_BILLING.write">
                <div className="border-border bg-muted grid grid-cols-2 gap-4 border-t px-5.75 py-3.75">
                    <Button
                        variant="secondary"
                        size="sm"
                        className="font-semibold"
                        aria-label={`Edit Plan, ${title}`}
                        onClick={onEdit}
                    >
                        Edit Plan
                    </Button>
                    {lastActive ? (
                        <DisabledReason reason={LAST_ACTIVE}>
                            {toggle}
                        </DisabledReason>
                    ) : (
                        toggle
                    )}
                </div>
            </Can>
        </article>
    );
}

/** Both fees come from billing rates, so a new plan has none yet. */
function PlanPrice({
    monthly,
    annual,
}: {
    monthly: number | null;
    annual: number | null;
}) {
    return (
        <>
            <p className="text-display text-foreground leading-13 font-bold break-words">
                {monthly == null ? (
                    "No price yet"
                ) : (
                    <>
                        {formatPrice(monthly)}
                        <span aria-hidden="true">/mth</span>
                        <span className="sr-only"> per month</span>
                    </>
                )}
            </p>
            <p className="text-muted-foreground text-base leading-5.25">
                {monthly == null ? (
                    // Not the plan's own rate page, which is empty without a rate.
                    <Link
                        href="/billing"
                        className="text-primary focus-ring rounded-sm underline underline-offset-4"
                    >
                        Set under billing rates
                    </Link>
                ) : annual == null ? (
                    "No annual price"
                ) : (
                    `${formatPrice(annual)} billed annually`
                )}
            </p>
        </>
    );
}

function Limit({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <li>
            <span aria-hidden="true">• </span>
            {label}:{" "}
            <strong className="text-foreground font-bold">{children}</strong>
        </li>
    );
}
