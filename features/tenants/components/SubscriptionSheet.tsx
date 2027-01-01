"use client";

import * as React from "react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePlans } from "@/features/plans/hooks/usePlans";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import {
    LossDialog,
    useLossCheck,
} from "@/features/tenants/components/LossDialog";
import { AssignedPlanField } from "@/features/tenants/components/PlanOption";
import { useSubscriptionController } from "@/features/tenants/hooks/useSubscriptionController";
import {
    anyLoss,
    featuresOn,
    lossesOf,
    subscriptionClash,
    subscriptionValues,
    toSubscriptionInput,
    type SubscriptionValues,
    type TenantVersion,
} from "@/features/tenants/safety";
import { featureLabel, hoursText } from "@/features/tenants/tenantLabels";
import type { SubscriptionInput } from "@/features/tenants/types";
import { readFresh, useClash } from "@/hooks/useClash";
import { formatNumber } from "@/lib/format";

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-2.75";

/** What a blank limit means, with the plan's own value once it is known. */
function limitHint(
    plan: { limit: number | null; text: (limit: number) => string } | undefined,
) {
    if (!plan) return "Leave blank to use the plan’s limit.";
    return plan.limit == null
        ? "Leave blank for no limit, as on the plan."
        : `Leave blank to use the plan’s limit, ${plan.text(plan.limit)}.`;
}

/** How many patients are active, and whether the limit is lower (AC-14). */
function patientsInUse(
    typed: string,
    planLimit: number | null | undefined,
    active: number,
) {
    const text = typed.trim();
    const limit = text ? Number(text) : planLimit;
    return limit != null && limit < active
        ? `${formatNumber(active)} active now, which is more than this limit.`
        : `${formatNumber(active)} active now.`;
}

/** The Figma lists the first four features on the left, the rest on the right. */
const LEFT_COLUMN = 4;

const CLASH_TEXT = {
    saveText:
        "Someone else changed this tenant after you opened it. Reload to see their changes, which clears what you typed. Saving anyway keeps what you changed here, and keeps their changes everywhere else.",
    reloadText:
        "This tenant’s plan was changed, or it was deactivated, after you opened it. What you typed was meant for how it was before, so it can no longer be saved. Reload to see it as it is now. This clears what you typed.",
};

/**
 * Subscription Configuration (spec 0029, Figma node 4604:118707): this
 * tenant's plan, limits, dates and features. It keeps the version it mounted
 * with, so give it a new `key` each time it opens. Before saving it reads the
 * tenant again, then asks about someone else's change, then about what the
 * tenant would lose. Closes itself once `onSave` resolves.
 */
export function SubscriptionSheet({
    open,
    onOpenChange,
    version,
    onReload,
    onSave,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    version: TenantVersion;
    /** Starts again from this newer version. */
    onReload: (now: TenantVersion) => void;
    onSave: (input: SubscriptionInput) => Promise<void>;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const formId = React.useId();
    const [opened] = React.useState(version);
    const [initial] = React.useState(() => subscriptionValues(version));
    const { tenant, usage } = opened.detail;
    const { allowed, plans } = usePlans();
    const clash = useClash();
    const loss = useLossCheck();

    const save = async (values: SubscriptionValues) => {
        const now = await readFresh(() => tenantsApi.version(tenant.id));
        if (!now) return;
        const found = subscriptionClash(opened, now);
        const answer =
            found === "none" ? "save" : await clash.ask(found === "ask");
        if (answer === "cancel") return;
        if (answer === "reload") {
            onReload(now);
            return;
        }
        const input = toSubscriptionInput({ values, initial, now, plans });
        if (!input) return;
        const losses = lossesOf({
            input,
            now,
            plans,
            patientLimitChanged: values.maxPatients !== initial.maxPatients,
        });
        if (anyLoss(losses) && !(await loss.ask(losses))) return;
        await onSave(input);
        onOpenChange(false);
    };
    const { formik, choosePlan, setFeature, dirty, isLoading } =
        useSubscriptionController({ initial, onSave: save });
    const { values } = formik;

    const plan = plans.find(({ code }) => code && code === values.planCode);
    const included = featuresOn(plan, opened, plans);
    const features = [
        ...new Set([
            ...opened.subscription.features.flatMap(({ key }) => key ?? []),
            ...included,
        ]),
    ].map(key => ({ key, included: included.includes(key) }));

    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };

    const blocked = !values.planCode
        ? "Choose a plan first"
        : dirty
          ? null
          : "No changes yet";
    const submit = (
        <SubmitButton
            formik={formik}
            form={formId}
            loading={isLoading}
            size="lg"
            className="font-semibold"
        >
            Save Configuration
        </SubmitButton>
    );
    // Nobody without plan access can give this tenant the plan it needs.
    const canSave = allowed || tenant.planCode !== null;

    return (
        <SideSheet
            open={open}
            onOpenChange={change}
            returnFocusTo={returnFocusTo}
            title="Subscription Configuration"
            className="data-nested-dialog-open:brightness-50"
            titleClassName="leading-[normal] font-bold"
            description={
                <span className="-mt-0.5 mb-1 block text-base leading-[normal]">
                    {tenant.name} · {tenant.reference}
                </span>
            }
            footerClassName="grid grid-cols-2 border-t-0 pt-5.75 pb-6"
            footer={
                <>
                    <Button
                        variant="secondary"
                        size="lg"
                        className="font-semibold"
                        disabled={isLoading}
                        onClick={() => change(false)}
                    >
                        Cancel
                    </Button>
                    {canSave &&
                        (blocked ? (
                            <DisabledReason reason={blocked}>
                                {submit}
                            </DisabledReason>
                        ) : (
                            submit
                        ))}
                </>
            }
        >
            <Form id={formId} formik={formik} className="gap-6">
                <Section title="Assigned Subscription Plan">
                    <AssignedPlanField
                        label="Subscription plan"
                        tenant={tenant}
                        field={formik.getFieldProps("planCode")}
                        meta={formik.getFieldMeta("planCode")}
                        helpers={formik.getFieldHelpers("planCode")}
                        onChoose={choosePlan}
                    />
                </Section>
                <Section title="Subscription Plan">
                    <div className="grid items-start gap-6 sm:grid-cols-2">
                        <TextField
                            label="Visit Duration Cap"
                            placeholder="Enter visit duration cap"
                            hint={limitHint(
                                plan && {
                                    limit: plan.visitHoursCap,
                                    text: hoursText,
                                },
                            )}
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={3}
                            className={FIELD_CLASS}
                            field={formik.getFieldProps("visitHoursCap")}
                            meta={formik.getFieldMeta("visitHoursCap")}
                        />
                        <TextField
                            label="Maximum Active Patients"
                            placeholder="Enter maximum active patients"
                            hint={[
                                limitHint(
                                    plan && {
                                        limit: plan.maxPatients,
                                        text: formatNumber,
                                    },
                                ),
                                patientsInUse(
                                    values.maxPatients,
                                    plan?.maxPatients,
                                    usage.activePatients,
                                ),
                            ].join(" ")}
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={7}
                            className={FIELD_CLASS}
                            field={formik.getFieldProps("maxPatients")}
                            meta={formik.getFieldMeta("maxPatients")}
                        />
                        <DateField
                            label="Start Date"
                            className={FIELD_CLASS}
                            field={formik.getFieldProps("startDate")}
                            meta={formik.getFieldMeta("startDate")}
                            helpers={formik.getFieldHelpers("startDate")}
                        />
                        <DateField
                            label="Renewal Date"
                            className={FIELD_CLASS}
                            field={formik.getFieldProps("renewalDate")}
                            meta={formik.getFieldMeta("renewalDate")}
                            helpers={formik.getFieldHelpers("renewalDate")}
                        />
                    </div>
                </Section>
                <FeatureAccess
                    features={features}
                    disabled={formik.values.disabledFeatures}
                    onChange={setFeature}
                />
            </Form>
            <ClashDialog {...clash.dialog} {...CLASH_TEXT} />
            <LossDialog {...loss.dialog} />
        </SideSheet>
    );
}

function Section({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section aria-labelledby={titleId} className="flex flex-col gap-6">
            <h3
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-semibold"
            >
                {title}
            </h3>
            {children}
        </section>
    );
}

type FeatureProps = {
    /** `included`: the chosen plan has it. */
    features: readonly { key: string; included: boolean }[];
    /** Keys of the plan's features that are switched off. */
    disabled: readonly string[];
    onChange: (key: string, enabled: boolean) => void;
};

/** One switch for each feature, in two tables side by side. */
function FeatureAccess({ features, ...props }: FeatureProps) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border flex flex-col gap-5 rounded-md border p-6"
        >
            <h3
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                Feature access
            </h3>
            <div className="grid sm:grid-cols-2">
                <FeatureTable
                    label="Feature access"
                    features={features.slice(0, LEFT_COLUMN)}
                    {...props}
                />
                <FeatureTable
                    label="More feature access"
                    features={features.slice(LEFT_COLUMN)}
                    {...props}
                />
            </div>
        </section>
    );
}

function FeatureTable({
    label,
    features,
    disabled,
    onChange,
}: FeatureProps & { label: string }) {
    const id = React.useId();
    return (
        <table
            aria-label={label}
            className="h-fit w-full table-fixed border-separate border-spacing-0"
        >
            <thead>
                <tr className="text-muted-foreground h-11 text-sm">
                    <th
                        scope="col"
                        className="border-border border-b text-left font-medium"
                    >
                        Feature
                    </th>
                    <th
                        scope="col"
                        className="border-border border-b text-center font-medium"
                    >
                        Tenant Access
                    </th>
                </tr>
            </thead>
            <tbody>
                {features.map(({ key, included }) => {
                    const control = (
                        <Switch
                            size="sm"
                            className="align-middle"
                            aria-labelledby={`${id}-${key}`}
                            checked={included && !disabled.includes(key)}
                            onCheckedChange={checked => onChange(key, checked)}
                        />
                    );
                    return (
                        <tr key={key} className="h-15">
                            <th
                                scope="row"
                                id={`${id}-${key}`}
                                className="text-foreground text-left text-base font-normal"
                            >
                                {featureLabel(key)}
                            </th>
                            <td className="text-center">
                                {included ? (
                                    control
                                ) : (
                                    <DisabledReason reason="Not included in this plan">
                                        {control}
                                    </DisabledReason>
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
