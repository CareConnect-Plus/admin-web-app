"use client";

import * as React from "react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AssignedPlanCard } from "@/features/tenants/components/PlanOption";
import { useSubscriptionController } from "@/features/tenants/hooks/useSubscriptionController";
import { featureLabel } from "@/features/tenants/tenantLabels";
import type {
    Subscription,
    SubscriptionInput,
    Tenant,
    TenantFeature,
} from "@/features/tenants/types";

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-2.75";

const LIMIT_HINT = "Leave blank to use the plan’s limit.";

/** The Figma lists the first four features on the left, the rest on the right. */
const LEFT_COLUMN = 4;

/**
 * Subscription Configuration (spec 0029, Figma node 4604:118707): this
 * tenant's own limits, dates and features. The plan is shown, not changed.
 * Closes itself once `onSave` resolves.
 */
export function SubscriptionSheet({
    open,
    onOpenChange,
    tenant,
    subscription,
    onSave,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    tenant: Tenant;
    subscription: Subscription;
    onSave: (input: SubscriptionInput) => Promise<void>;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const formId = React.useId();
    const { formik, setFeature, dirty, isLoading } = useSubscriptionController({
        tenant,
        subscription,
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
        },
    });

    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };

    const blocked = !tenant.planCode
        ? "No plan is assigned"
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

    return (
        <SideSheet
            open={open}
            onOpenChange={change}
            returnFocusTo={returnFocusTo}
            title="Subscription Configuration"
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
                    {blocked ? (
                        <DisabledReason reason={blocked}>
                            {submit}
                        </DisabledReason>
                    ) : (
                        submit
                    )}
                </>
            }
        >
            <Form id={formId} formik={formik} className="gap-6">
                <Section title="Assigned Subscription Plan">
                    <AssignedPlanCard tenant={tenant} />
                </Section>
                <Section title="Subscription Plan">
                    <div className="grid items-start gap-6 sm:grid-cols-2">
                        <TextField
                            label="Visit Duration Cap"
                            placeholder="Enter visit duration cap"
                            hint={LIMIT_HINT}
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
                            hint={LIMIT_HINT}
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
                    features={subscription.features}
                    disabled={formik.values.disabledFeatures}
                    onChange={setFeature}
                />
            </Form>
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
    features: readonly TenantFeature[];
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
                {features.map(({ key, planIncludes }) => {
                    if (!key) return null;
                    const control = (
                        <Switch
                            size="sm"
                            className="align-middle"
                            aria-labelledby={`${id}-${key}`}
                            checked={planIncludes && !disabled.includes(key)}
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
                                {planIncludes ? (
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
