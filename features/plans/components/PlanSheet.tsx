"use client";

import * as React from "react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PLAN_FEATURES } from "@/features/plans/features";
import {
    PLAN_NAME_MAX,
    usePlanController,
} from "@/features/plans/hooks/usePlanController";
import type { Plan, PlanInput } from "@/features/plans/types";
import type { SaveResult } from "@/lib/saving";

/** This Figma frame draws 48px inputs with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3";

const LIMIT_HINT = "Leave blank for no limit.";

/**
 * Create Subscription Plan, or Edit when `plan` is given (spec 0022, Figma
 * nodes 4604:117765, 4604:117814 and 4604:117863). Closes itself once `onSave`
 * answers "saved".
 */
export function PlanSheet({
    open,
    onOpenChange,
    plan,
    onSave,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    plan: Plan | null;
    onSave: (input: PlanInput) => Promise<SaveResult>;
    /** A dialog that opens over the sheet. */
    children?: React.ReactNode;
}) {
    const formId = React.useId();
    const editing = plan !== null;
    const { formik, setFeature, dirty, isLoading } = usePlanController({
        plan,
        onSave: async input => {
            const result = await onSave(input);
            if (result === "saved") onOpenChange(false);
            return result;
        },
    });

    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };

    const submit = (
        <SubmitButton
            formik={formik}
            form={formId}
            loading={isLoading}
            size="lg"
            className="font-semibold"
        >
            {editing ? "Save Changes" : "Create Plan"}
        </SubmitButton>
    );

    return (
        <SideSheet
            open={open}
            onOpenChange={change}
            className="data-nested-dialog-open:brightness-50"
            title={
                editing ? "Edit Subscription Plan" : "Create Subscription Plan"
            }
            titleClassName="leading-[normal] font-bold"
            description={
                <span className="-mt-0.5 mb-1 block text-base leading-[normal]">
                    {editing
                        ? "Update the plan's usage limits and included features. Changes apply at once to every organisation on it."
                        : "Set up a subscription plan by defining its usage limits and included features. You set its price under billing rates."}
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
                    {dirty ? (
                        submit
                    ) : (
                        <DisabledReason
                            reason={
                                editing
                                    ? "No changes yet"
                                    : "Enter the plan details first"
                            }
                        >
                            {submit}
                        </DisabledReason>
                    )}
                </>
            }
        >
            <Form id={formId} formik={formik} className="gap-5">
                <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                    <TextField
                        label="Plan Name"
                        placeholder="Enter plan name"
                        autoComplete="off"
                        maxLength={PLAN_NAME_MAX}
                        className={FIELD_CLASS}
                        field={formik.getFieldProps("name")}
                        meta={formik.getFieldMeta("name")}
                    />
                    <TextField
                        label="Visit Duration Cap"
                        placeholder="Enter visit duration cap"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={3}
                        className={FIELD_CLASS}
                        hint={LIMIT_HINT}
                        field={formik.getFieldProps("visitHoursCap")}
                        meta={formik.getFieldMeta("visitHoursCap")}
                    />
                    <TextField
                        label="Maximum Active Carers"
                        placeholder="Enter maximum active carers"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={7}
                        className={FIELD_CLASS}
                        hint={LIMIT_HINT}
                        field={formik.getFieldProps("maxCarers")}
                        meta={formik.getFieldMeta("maxCarers")}
                    />
                    <TextField
                        label="Maximum Active Patients"
                        placeholder="Enter maximum active patients"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={7}
                        className={FIELD_CLASS}
                        hint={LIMIT_HINT}
                        field={formik.getFieldProps("maxPatients")}
                        meta={formik.getFieldMeta("maxPatients")}
                    />
                </div>
                <FeatureAccess
                    included={formik.values.features}
                    onChange={setFeature}
                />
            </Form>
            {children}
        </SideSheet>
    );
}

/** The Feature access card: one switch for each feature a plan can include. */
function FeatureAccess({
    included,
    onChange,
}: {
    included: readonly string[];
    onChange: (key: string, included: boolean) => void;
}) {
    const id = React.useId();

    return (
        <section
            aria-labelledby={`${id}-title`}
            className="border-border flex flex-col gap-5 rounded-md border p-6"
        >
            <h3
                id={`${id}-title`}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                Feature access
            </h3>
            <table
                aria-labelledby={`${id}-title`}
                className="w-full table-fixed border-separate border-spacing-0"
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
                    {PLAN_FEATURES.map(({ key, label }) => (
                        <tr key={key} className="h-15">
                            <th
                                scope="row"
                                id={`${id}-${key}`}
                                className="text-foreground text-left text-base font-normal"
                            >
                                {label}
                            </th>
                            <td className="text-center">
                                <Switch
                                    size="sm"
                                    className="align-middle"
                                    aria-labelledby={`${id}-${key}`}
                                    checked={included.includes(key)}
                                    onCheckedChange={checked =>
                                        onChange(key, checked)
                                    }
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}
