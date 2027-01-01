"use client";

import type * as React from "react";
import { CheckIcon } from "lucide-react";

import { FieldShell } from "@/components/form/field-shell";
import { blurOutside } from "@/components/form/radio-group-field";
import { visibleError, type HelperFieldProps } from "@/components/form/types";
import { Badge } from "@/components/ui/badge";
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
                {plan.status === "ARCHIVED" && (
                    <Badge tone="neutral">Archived</Badge>
                )}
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
    choices = assignable(plans),
    onChoose,
    field,
    meta,
    helpers,
    label,
    className,
}: HelperFieldProps<string | null> & {
    plans: readonly Plan[];
    /** The plans on offer, when not simply every active one. */
    choices?: readonly Plan[];
    /** When choosing changes more than this field. */
    onChoose?: (code: string) => void;
}) {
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
                    onValueChange={next => {
                        if (onChoose) onChoose(next as string);
                        else void helpers.setValue(next as string);
                    }}
                    onBlur={blurOutside(() => void helpers.setTouched(true))}
                    className="gap-5"
                >
                    {choices.map(plan => (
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
 * The plan in Subscription Configuration (Figma node 4604:118707, which only
 * draws the plan the tenant is on). Another one can be chosen when the plans
 * can be read and the tenant's own is among them. Otherwise it only shows, and
 * says why.
 */
export function AssignedPlanField({
    tenant: { planCode, planName },
    ...props
}: HelperFieldProps<string | null> & {
    tenant: Pick<Tenant, "planCode" | "planName">;
    onChoose: (code: string) => void;
}) {
    const { allowed, query } = usePlans();
    const name = planCode && (
        <p className="text-foreground text-base font-semibold">
            {planTitle(planName ?? planCode)}
        </p>
    );
    if (!allowed)
        return (
            <div className="flex flex-col gap-1">
                {name}
                <p className={NOTE}>
                    {planCode
                        ? "You need access to Subscription and Billing to change the plan."
                        : "No plan is assigned. Someone with access to Subscription and Billing must choose one before this can be saved."}
                </p>
            </div>
        );
    return (
        <div className="flex flex-col gap-4">
            {!query.data && name}
            <Loaded query={query} label="the plans">
                {plans => {
                    const current = plans.find(
                        ({ code }) => code && code === planCode,
                    );
                    if (planCode && !current)
                        return (
                            <div className="flex flex-col gap-1">
                                {name}
                                <p className={NOTE}>
                                    This plan is not in the list of plans, so
                                    what a change would do cannot be worked out.
                                    It cannot be changed here.
                                </p>
                            </div>
                        );
                    const active = assignable(plans);
                    const choices =
                        current && !active.includes(current)
                            ? [current, ...active]
                            : active;
                    if (choices.length === 0)
                        return (
                            <p className={NOTE}>
                                There are no active plans yet.
                            </p>
                        );
                    return (
                        <PlanCards {...props} plans={plans} choices={choices} />
                    );
                }}
            </Loaded>
        </div>
    );
}
