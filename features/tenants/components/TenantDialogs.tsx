"use client";

import type * as React from "react";
import { addDays, format, parseISO } from "date-fns";
import type { FormikProps } from "formik";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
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
    DETAILS_MAX,
    useEndAccessController,
} from "@/features/tenants/hooks/useEndAccessController";
import { useExtendRenewalController } from "@/features/tenants/hooks/useExtendRenewalController";
import {
    DEACTIVATION_REASONS,
    DEACTIVATION_TYPES,
    EXTENSION_REASONS,
    SUSPENSION_REASONS,
} from "@/features/tenants/tenantLabels";
import type {
    ExtendRenewalInput,
    TenantStatusInput,
} from "@/features/tenants/types";
import { formatDate, toIsoDate } from "@/lib/format";

/** This Figma draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 [&>button_svg]:size-5 [&>textarea]:rounded-sm [&>textarea]:px-2.75 [&>textarea]:py-2.75 [&>textarea]:leading-4.5 **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-2.75";

const optionsOf = (labels: readonly string[]) =>
    labels.map(label => ({ value: label, label }));

type TenantDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Takes focus on close, because the menu that opened this is gone. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
};

/**
 * The Figma tenant modal: title and supporting line, the form, then Cancel and
 * the action as equal buttons. The action is greyed out, and says why, until
 * the choices are made. Nothing closes it while the action runs.
 */
function TenantDialog<Values extends object>({
    open,
    onOpenChange,
    returnFocusTo,
    title,
    description,
    formik,
    isLoading,
    actionLabel,
    destructive = false,
    blockedReason,
    children,
}: TenantDialogProps & {
    title: string;
    description: string;
    formik: FormikProps<Values>;
    isLoading: boolean;
    actionLabel: string;
    destructive?: boolean;
    blockedReason: string | null;
    children: React.ReactNode;
}) {
    const { finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });
    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };
    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            variant={destructive ? "destructive" : "primary"}
            className="font-semibold"
        >
            {actionLabel}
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
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="gap-4">
                    {children}
                    <DialogFooter className="grid grid-cols-2 pt-10 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            className="font-semibold"
                            disabled={isLoading}
                            onClick={() => change(false)}
                        >
                            Cancel
                        </Button>
                        {blockedReason ? (
                            <DisabledReason reason={blockedReason}>
                                {submit}
                            </DisabledReason>
                        ) : (
                            submit
                        )}
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

/**
 * ASSUMED: a renewal only moves later, and never into the past. ISO days
 * compare as text.
 */
export function earliestRenewal(
    current: string,
    today = toIsoDate(new Date()),
) {
    const from = current > today ? current : today;
    return format(addDays(parseISO(from), 1), "yyyy-MM-dd");
}

/** Extend Renewal (Figma nodes 4604:118792 and 4604:118812). */
export function ExtendRenewalDialog({
    renewalDate,
    onSave,
    ...dialog
}: TenantDialogProps & {
    renewalDate: string;
    onSave: (input: ExtendRenewalInput) => Promise<void>;
}) {
    const { formik, isLoading } = useExtendRenewalController({
        onSave: async input => {
            await onSave(input);
            dialog.onOpenChange(false);
        },
    });
    const { values } = formik;

    return (
        <TenantDialog
            {...dialog}
            title="Extend Renewal"
            description="Update the subscription expiry date for this tenant."
            formik={formik}
            isLoading={isLoading}
            actionLabel="Extend Renewal"
            blockedReason={
                !values.renewalDate
                    ? "Choose the new renewal date first"
                    : !values.reason
                      ? "Choose a reason first"
                      : null
            }
        >
            <TextField
                label="Current Renewal Date"
                disabled
                className={FIELD_CLASS}
                field={{
                    name: "currentRenewalDate",
                    value: formatDate(renewalDate),
                    onChange: () => {},
                    onBlur: () => {},
                }}
                meta={{
                    value: "",
                    touched: false,
                    initialTouched: false,
                    initialError: undefined,
                }}
            />
            <DateField
                label="New Renewal Date"
                placeholder="Select new renewal date"
                minDate={earliestRenewal(renewalDate)}
                className={FIELD_CLASS}
                field={formik.getFieldProps("renewalDate")}
                meta={formik.getFieldMeta("renewalDate")}
                helpers={formik.getFieldHelpers("renewalDate")}
            />
            <SelectField
                label="Reason for Extension"
                placeholder="Select a reason"
                options={optionsOf(EXTENSION_REASONS)}
                className={FIELD_CLASS}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
                helpers={formik.getFieldHelpers("reason")}
            />
        </TenantDialog>
    );
}

const SUSPEND = {
    title: "Suspend Tenant",
    description:
        "Suspending this tenant will prevent its users from accessing CareConnect. The organization's data will remain intact and accessible to authorized Super Admins.",
    reasonLabel: "Reason for Suspension",
    reasons: optionsOf(SUSPENSION_REASONS),
    detailsClassName: "[&>textarea]:h-21.5 [&>textarea]:min-h-21.5",
};

const DEACTIVATE = {
    title: "Deactivate Tenant",
    description:
        "This action will permanently end the tenant's access to CareConnect and initiate the data retention process. The tenant's data will be retained for the defined retention period before archival.",
    reasonLabel: "Reason for Deactivation",
    reasons: optionsOf(DEACTIVATION_REASONS),
    detailsClassName: "[&>textarea]:h-28.25 [&>textarea]:min-h-28.25",
};

/**
 * Suspend Tenant (Figma nodes 4604:118773 and 4604:118852), or Deactivate
 * Tenant (4604:118832 and 4604:118871), which also asks for a type.
 */
export function EndAccessDialog({
    action,
    onSave,
    ...dialog
}: TenantDialogProps & {
    action: "suspend" | "deactivate";
    onSave: (input: TenantStatusInput) => Promise<void>;
}) {
    const deactivating = action === "deactivate";
    const copy = deactivating ? DEACTIVATE : SUSPEND;
    const { formik, isLoading } = useEndAccessController({
        withType: deactivating,
        onSave: async input => {
            await onSave(input);
            dialog.onOpenChange(false);
        },
    });
    const { values } = formik;

    return (
        <TenantDialog
            {...dialog}
            title={copy.title}
            description={copy.description}
            formik={formik}
            isLoading={isLoading}
            actionLabel={copy.title}
            destructive
            blockedReason={
                deactivating && !values.type
                    ? "Choose a type first"
                    : !values.reason
                      ? "Choose a reason first"
                      : null
            }
        >
            {deactivating && (
                <SelectField
                    label="Deactivation Type"
                    placeholder="Select deactivation type"
                    options={optionsOf(DEACTIVATION_TYPES)}
                    className={FIELD_CLASS}
                    field={formik.getFieldProps("type")}
                    meta={formik.getFieldMeta("type")}
                    helpers={formik.getFieldHelpers("type")}
                />
            )}
            <SelectField
                label={copy.reasonLabel}
                placeholder="Select a reason"
                options={copy.reasons}
                className={FIELD_CLASS}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
                helpers={formik.getFieldHelpers("reason")}
            />
            <TextareaField
                label="Additional Details"
                placeholder="Provide more information…"
                maxLength={DETAILS_MAX}
                className={`${FIELD_CLASS} ${copy.detailsClassName}`}
                field={formik.getFieldProps("details")}
                meta={formik.getFieldMeta("details")}
            />
        </TenantDialog>
    );
}
