"use client";

import * as React from "react";
import type { FieldHelperProps } from "formik";

import { PillsField } from "@/components/form/pills-field";
import { TextareaField } from "@/components/form/textarea-field";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";
import { useChoicesController } from "@/features/patients/hooks/useChoicesController";
import { NOTE_MAX } from "@/features/patients/hooks/useHealthRecordController";
import { textOptions } from "@/features/patients/patientLabels";
import { cn } from "@/lib/utils";

type FieldsProps = {
    label: string;
    /** The dialog title already says what the choices are. */
    labelHidden?: boolean;
    options: readonly string[];
    initial: string[];
    submitLabel: string;
    /** Keeps the action blocked until the choice differs from `initial`. */
    needsChange?: boolean;
    /** Settles choices that cannot go together. */
    settle?: (next: string[], before: string[]) => string[];
    /** When the choice has to be explained, such as removing a condition. */
    needsReason?: (choices: string[]) => boolean;
    onSave: (values: string[], reason: string) => void | Promise<void>;
};

/** Pick conditions or mobility aids from pills (Figma nodes 4676:103545 and 103656). */
export function ChoicesDialog({
    open,
    onOpenChange,
    title,
    description,
    returnFocusTo,
    onSave,
    ...fields
}: FieldsProps & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            returnFocusTo={returnFocusTo}
        >
            <ChoicesFields
                {...fields}
                onSave={async (values, reason) => {
                    await onSave(values, reason);
                    onOpenChange(false);
                }}
            />
        </FormDialog>
    );
}

function ChoicesFields({
    label,
    labelHidden,
    options,
    initial,
    submitLabel,
    needsChange = false,
    settle = next => next,
    needsReason,
    onSave,
}: FieldsProps) {
    const { formik, filled, changed, asksReason } = useChoicesController({
        initial,
        needsReason,
        onSave,
    });
    const helpers = formik.getFieldHelpers("choices") as FieldHelperProps<
        string[]
    >;
    return (
        <DialogForm
            formik={formik}
            submitLabel={submitLabel}
            blocked={
                needsChange && !changed
                    ? NO_CHANGES
                    : !filled
                      ? FILL_FIRST
                      : null
            }
        >
            <PillsField
                multiple
                label={label}
                labelHidden={labelHidden}
                options={textOptions(options)}
                className="gap-2 [&>label]:leading-4.5"
                field={formik.getFieldProps("choices")}
                meta={formik.getFieldMeta("choices")}
                helpers={{
                    ...helpers,
                    setValue: next =>
                        helpers.setValue(settle(next, formik.values.choices)),
                }}
            />
            {asksReason && (
                <TextareaField
                    label="Reason for Removal"
                    placeholder="Explain why a condition is being removed"
                    rows={2}
                    maxLength={NOTE_MAX}
                    className={cn(
                        DIALOG_FIELD,
                        "**:data-[slot=textarea]:min-h-20",
                    )}
                    field={formik.getFieldProps("reason")}
                    meta={formik.getFieldMeta("reason")}
                />
            )}
        </DialogForm>
    );
}
