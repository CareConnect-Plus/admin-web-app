"use client";

import type * as React from "react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { useDialogAction } from "@/components/patterns/dialogs/action-dialog";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    useBillingRateController,
    type MoneyField,
} from "@/features/billing/hooks/useBillingRateController";
import type { RateSaveResult } from "@/features/billing/hooks/useRateActions";
import type { PlanRate, RateInput } from "@/features/billing/types";
import type { Plan } from "@/features/plans/types";
import { toIsoDate } from "@/lib/format";

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-2.75 [&>button_svg]:size-5";

type BillingRateDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The plans to choose from. One plan is shown as a fixed name instead. */
    plans: readonly Plan[] | Plan;
    /** The rate being changed. Without one, this configures the first rate. */
    current?: PlanRate | null;
    /** `onRead` takes the current rate of each fresh read. */
    onSave: (
        planId: string,
        input: RateInput,
        onRead: (current: PlanRate | null) => void,
    ) => Promise<RateSaveResult>;
    /** Takes focus on close when the button that opened this is gone. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
    /** A dialog that opens over this one. */
    children?: React.ReactNode;
};

/**
 * Configure Billing Rate (Figma nodes 4604:120707 and 4604:120757), or Update
 * Billing Rate when `current` is given (4604:120732 and 4604:120782). Closes
 * itself once `onSave` answers "saved" or "reloaded".
 */
export function BillingRateDialog({
    open,
    onOpenChange,
    plans,
    current = null,
    onSave,
    returnFocusTo,
    children,
}: BillingRateDialogProps) {
    const fixedPlan = "id" in plans ? plans : null;
    const options = "id" in plans ? [] : plans;
    const action = current ? "Update Billing Rate" : "Configure Billing Rate";

    const { formik, moneyProps, reset, changed, annualHint, isLoading } =
        useBillingRateController({
            planId: fixedPlan?.id ?? null,
            current,
            onSave: async (planId, input, onRead) => {
                const result = await onSave(planId, input, onRead);
                if (result === "saved" || result === "reloaded")
                    onOpenChange(false);
                return result;
            },
        });
    const { finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });

    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) reset();
    };

    const money = (
        name: MoneyField,
        label: string,
        placeholder: string,
        hint?: string,
    ) => (
        <TextField
            label={label}
            placeholder={placeholder}
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            hint={hint}
            className={FIELD_CLASS}
            field={moneyProps(name)}
            meta={formik.getFieldMeta(name)}
        />
    );

    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            className="px-2 font-semibold"
        >
            {action}
        </SubmitButton>
    );

    return (
        <Dialog open={open} onOpenChange={change}>
            <DialogContent
                finalFocus={finalFocus}
                className="gap-6 [&>[data-slot=dialog-close]_svg]:size-6"
            >
                <DialogHeader className="gap-0.5 pr-0">
                    <DialogTitle className="pr-10 leading-[normal] font-bold">
                        {action}
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        {current
                            ? "The new rate starts on the effective date."
                            : "Configure subscription fees and overage charges for the selected plan, and set when the new rates take effect."}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="gap-5">
                    {fixedPlan ? (
                        <TextField
                            label="Plan Name"
                            disabled
                            className={FIELD_CLASS}
                            field={{
                                ...formik.getFieldProps("planId"),
                                value: fixedPlan.name,
                            }}
                            meta={formik.getFieldMeta("planId")}
                        />
                    ) : (
                        <SelectField
                            label="Plan"
                            placeholder="Select plan"
                            options={options.map(plan => ({
                                value: plan.id,
                                label:
                                    plan.status === "ARCHIVED"
                                        ? `${plan.name} (Archived)`
                                        : plan.name,
                            }))}
                            className={FIELD_CLASS}
                            field={formik.getFieldProps("planId")}
                            meta={formik.getFieldMeta("planId")}
                            helpers={formik.getFieldHelpers("planId")}
                        />
                    )}
                    {money(
                        "monthlyFee",
                        "Monthly Fee",
                        "Enter subscription monthly fee",
                    )}
                    {money(
                        "annualFee",
                        "Annual Fee",
                        "Enter subscription annual fee",
                        annualHint,
                    )}
                    <div className="grid grid-cols-2 items-start gap-4">
                        {money(
                            "overagePerPatient",
                            "Overage per Patient",
                            "Enter overage fee",
                        )}
                        {money(
                            "overagePerCarer",
                            "Overage per Carer",
                            "Enter overage fee",
                        )}
                    </div>
                    <DateField
                        label="Effective Date"
                        placeholder="Enter effective date"
                        minDate={toIsoDate(new Date())}
                        className={FIELD_CLASS}
                        field={formik.getFieldProps("effectiveDate")}
                        meta={formik.getFieldMeta("effectiveDate")}
                        helpers={formik.getFieldHelpers("effectiveDate")}
                    />
                    <DialogFooter className="grid grid-cols-2 pt-9 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            className="font-semibold"
                            disabled={isLoading}
                            onClick={() => change(false)}
                        >
                            Cancel
                        </Button>
                        {changed ? (
                            submit
                        ) : (
                            <DisabledReason
                                reason={
                                    current
                                        ? "Change at least one price first"
                                        : "Enter the rate details first"
                                }
                            >
                                {submit}
                            </DisabledReason>
                        )}
                    </DialogFooter>
                </Form>
                {children}
            </DialogContent>
        </Dialog>
    );
}
