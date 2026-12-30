"use client";

import * as React from "react";

import { EmptyState } from "@/components/patterns/states";
import { ChartUpSolidIcon } from "@/features/metrics/icons";
import type { PlanAdoption } from "@/features/metrics/types";
import { Dash } from "@/features/reports/components/ReportBits";
import { formatPercent, humanizeEnum } from "@/lib/format";

export const FEATURES = [
    { key: "emar", label: "eMAR (Electronic Medication)" },
    { key: "iot", label: "IoT / BLE Monitoring" },
    { key: "lms", label: "LMS / Training" },
] as const satisfies readonly { key: keyof PlanAdoption; label: string }[];

type FeatureKey = (typeof FEATURES)[number]["key"];

/** "Starter Plan", or "No plan" for organizations without one. */
export const planLabel = ({ planCode }: PlanAdoption) =>
    planCode ? `${humanizeEnum(planCode)} Plan` : "No plan";

/** The share of a plan's organizations that used a feature, or null for none. */
export const adoptionRate = (plan: PlanAdoption, feature: FeatureKey) =>
    plan.tenants > 0 ? plan[feature] / plan.tenants : null;

function AdoptionMeter({ rate }: { rate: number | null }) {
    if (rate === null) return <Dash label="No organizations on this plan" />;
    return (
        <span className="flex items-center gap-3">
            <span
                aria-hidden="true"
                className="bg-border h-2 min-w-0 flex-1 overflow-hidden rounded-full"
            >
                <span
                    className="bg-chart-2 block h-full rounded-full"
                    style={{ width: `${Math.min(1, rate) * 100}%` }}
                />
            </span>
            <span className="font-semibold">{formatPercent(rate)}</span>
        </span>
    );
}

/** How much each plan's organizations use each feature. */
export function FeatureAdoptionPanel({
    plans,
}: {
    plans: readonly PlanAdoption[];
}) {
    const titleId = React.useId();
    const hasData = plans.some(plan => plan.tenants > 0);

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-5 overflow-hidden rounded-xl border"
        >
            <div className="flex flex-col gap-2 px-5.75 pt-5.75">
                <h2
                    id={titleId}
                    className="text-foreground text-lg leading-5.75 font-semibold"
                >
                    Feature Adoption Rates by Plan Tier
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal]">
                    Percentage of active tenants utilizing each module
                    (aggregate only)
                </p>
            </div>
            {hasData ? (
                <div
                    role="region"
                    aria-labelledby={titleId}
                    // A region that scrolls sideways must be reachable by keyboard.
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                    tabIndex={0}
                    className="focus-ring-inset overflow-x-auto"
                >
                    <table
                        aria-labelledby={titleId}
                        className="w-full min-w-200 table-fixed text-left text-sm"
                    >
                        <thead>
                            <tr className="border-border bg-muted text-muted-foreground h-11 border-y">
                                <th
                                    scope="col"
                                    className="w-67 px-5.75 font-medium"
                                >
                                    Feature
                                </th>
                                {plans.map(plan => (
                                    <th
                                        key={plan.planCode ?? "none"}
                                        scope="col"
                                        className="px-6 font-medium"
                                    >
                                        {planLabel(plan)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {FEATURES.map(feature => (
                                <tr
                                    key={feature.key}
                                    className="border-border text-foreground h-18 not-last:border-b"
                                >
                                    <th
                                        scope="row"
                                        className="px-5.75 text-base leading-[normal] font-normal"
                                    >
                                        {feature.label}
                                    </th>
                                    {plans.map(plan => (
                                        <td
                                            key={plan.planCode ?? "none"}
                                            className="px-6"
                                        >
                                            <AdoptionMeter
                                                rate={adoptionRate(
                                                    plan,
                                                    feature.key,
                                                )}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <EmptyState
                    size="panel"
                    icon={ChartUpSolidIcon}
                    title="No feature adoption data yet"
                    text="Feature usage insights will appear here once tenant organizations begin using platform features."
                    className="min-h-58.25"
                />
            )}
        </section>
    );
}
