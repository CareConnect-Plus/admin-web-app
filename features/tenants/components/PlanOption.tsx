"use client";

import type * as React from "react";
import { CheckIcon } from "lucide-react";

import { FieldShell } from "@/components/form/field-shell";
import { blurOutside } from "@/components/form/radio-group-field";
import { visibleError, type HelperFieldProps } from "@/components/form/types";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { missing } from "@/features/billing/components/rateColumns";
import { planTitle } from "@/features/plans/components/PlanCard";
import { usePlans } from "@/features/plans/hooks/usePlans";
import type { Plan } from "@/features/plans/types";
import { Loaded } from "@/features/patients/components/PatientGate";
import {
    LayersThreeIcon,
    LayersTwoIcon,
    ZapIcon,
} from "@/features/tenants/icons";
import { planLimitsText } from "@/features/tenants/tenantLabels";
import type { Tenant } from "@/features/tenants/types";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The plans a tenant can be put on, cheapest first. The API knows a plan by its
 * code, so one without a code cannot be chosen.
 */
const assignable = (plans: readonly Plan[]) =>
    plans
        .filter(plan => plan.status === "ACTIVE" && plan.code)
        .sort(
            (a, b) => (a.monthlyFee ?? Infinity) - (b.monthlyFee ?? Infinity),
        );

/** The Figma's icons: one for the smallest plan, one for the largest. */
function PlanIcon({ plan, plans }: { plan: Plan; plans: readonly Plan[] }) {
    const choices = assignable(plans);
    if (plan.id === choices[0]?.id) return <LayersTwoIcon />;
    return plan.id === choices.at(-1)?.id ? <ZapIcon /> : <LayersThreeIcon />;
}

/** The Figma's 16px check box, drawn only. */
function Tick({ className }: { className: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "text-primary-foreground inline-flex size-4 shrink-0 items-center justify-center rounded-sm border [&_svg]:size-3",
                className,
            )}
        >
            <CheckIcon strokeWidth={3} />
        </span>
    );
}

/** What both cards draw: icon, name and tick, then the price and limits. */
function PlanCardBody({
    plan,
    plans,
    tick,
    dividerClassName,
}: {
    plan: Plan;
    plans: readonly Plan[];
    tick: React.ReactNode;
    dividerClassName: string;
}) {
    return (
        <>
            <span
                className={cn(
                    "flex items-center gap-3 py-2.75 pr-5 pl-3",
                    dividerClassName,
                )}
            >
                <span className="border-border bg-card text-foreground flex size-8 shrink-0 items-center justify-center rounded-sm border shadow-xs">
                    <PlanIcon plan={plan} plans={plans} />
                </span>
                <span className="text-foreground min-w-0 flex-1 text-base leading-[normal] font-semibold break-words">
                    {planTitle(plan.name)}
                </span>
                {tick}
            </span>
            <span className="flex flex-col gap-1 p-4">
                <span className="flex items-end gap-1">
                    <span className="text-foreground text-[2rem] leading-[normal] font-bold">
                        {plan.monthlyFee == null
                            ? missing
                            : formatPrice(plan.monthlyFee)}
                    </span>
                    <span className="text-muted-foreground pb-0.75 text-sm leading-[normal]">
                        per month
                    </span>
                </span>
                <span className="text-muted-foreground text-sm leading-[normal]">
                    {planLimitsText(plan)}
                </span>
            </span>
        </>
    );
}

const NOTE = "text-muted-foreground text-base";

/** Loads the plans, then shows the cards to choose from. */
export function PlanField(props: HelperFieldProps<string | null>) {
    const { allowed, query } = usePlans();
    if (!allowed)
        return (
            <p className={NOTE}>
                You need access to Subscription and Billing to choose a plan.
            </p>
        );
    return (
        <Loaded query={query} label="the plans">
            {plans =>
                assignable(plans).length === 0 ? (
                    <p className={NOTE}>There are no active plans yet.</p>
                ) : (
                    <PlanCards {...props} plans={plans} />
                )
            }
        </Loaded>
    );
}

/**
 * The Figma plan cards (node 4604:118629). They look like check boxes, but only
 * one plan can be chosen, so they are radios.
 */
function PlanCards({
    plans,
    field,
    meta,
    helpers,
    label,
    className,
}: HelperFieldProps<string | null> & { plans: readonly Plan[] }) {
    const error = visibleError(meta);
    return (
        <FieldShell
            label={label}
            labelHidden
            error={error}
            className={className}
        >
            {({ id, ...a11y }, { labelId }) => (
                <RadioGroup
                    {...a11y}
                    id={id}
                    aria-labelledby={labelId}
                    name={field.name}
                    value={field.value ?? null}
                    onValueChange={next =>
                        void helpers.setValue(next as string)
                    }
                    onBlur={blurOutside(() => void helpers.setTouched(true))}
                    className="gap-5"
                >
                    {assignable(plans).map(plan => (
                        <label
                            key={plan.id}
                            className={cn(
                                "group/plan border-border relative flex cursor-pointer flex-col rounded-xl border transition-colors",
                                "not-has-data-checked:hover:border-input",
                                // The second pixel sits outside the layout, so choosing a card moves nothing.
                                "has-data-checked:border-primary has-data-checked:inset-ring-primary has-data-checked:inset-ring",
                                "outline-ring has-[[role=radio]:focus-visible]:outline-2 has-[[role=radio]:focus-visible]:outline-offset-2 has-[[role=radio]:focus-visible]:outline-solid",
                                error && "not-has-data-checked:border-danger",
                            )}
                        >
                            {/* The radio itself is invisible; the tick shows its state. */}
                            <RadioGroupItem
                                value={plan.code}
                                className="absolute top-4.5 right-5 opacity-0"
                            />
                            <PlanCardBody
                                plan={plan}
                                plans={plans}
                                dividerClassName="border-border border-b group-has-data-checked/plan:border-primary group-has-data-checked/plan:border-b-2 group-has-data-checked/plan:pb-2.5"
                                tick={
                                    <Tick className="border-input group-has-data-checked/plan:border-primary group-has-data-checked/plan:bg-primary [&>svg]:invisible group-has-data-checked/plan:[&>svg]:visible" />
                                }
                            />
                        </label>
                    ))}
                </RadioGroup>
            )}
        </FieldShell>
    );
}

/**
 * The plan a tenant is on, to read only (Figma node 4604:118707). Only its name
 * when the plan itself cannot be read.
 */
export function AssignedPlanCard({
    tenant: { planCode, planName },
}: {
    tenant: Pick<Tenant, "planCode" | "planName">;
}) {
    const { plans } = usePlans();
    const plan = plans.find(p => p.code === planCode);
    if (!planCode) return <p className={NOTE}>No plan is assigned.</p>;
    if (!plan) return <p className={NOTE}>{planTitle(planName ?? planCode)}</p>;
    return (
        <div className="border-border flex flex-col rounded-xl border-2">
            <PlanCardBody
                plan={plan}
                plans={plans}
                dividerClassName="border-border border-b-2 py-2.5 pr-4.5 pl-2.5"
                tick={<Tick className="border-primary bg-primary" />}
            />
        </div>
    );
}
