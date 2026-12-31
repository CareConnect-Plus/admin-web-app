"use client";

import * as React from "react";

import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    NOTE_MAX,
    recordForm,
    TEXT_MAX,
    useHealthRecordController,
    type RecordForm,
    type RecordKind,
    type RecordValues,
} from "@/features/patients/hooks/useHealthRecordController";
import { cn } from "@/lib/utils";

export type RecordTarget = {
    kind: RecordKind;
    /** The record's id, or null to add one. */
    id: string | null;
    values?: RecordValues;
};

/**
 * Add or update a medication or allergy, or update mobility or cognition
 * (Figma nodes 4676:103209 to 4676:103420).
 */
export function HealthRecordDialog({
    target,
    onSave,
    ...dialog
}: DialogProps & {
    target: RecordTarget | null;
    onSave: (target: RecordTarget, values: RecordValues) => Promise<void>;
}) {
    if (!target) return null;
    return (
        <RecordDialog
            {...dialog}
            form={recordForm(target.kind, target.id === null)}
            values={target.values}
            onSave={values => onSave(target, values)}
        />
    );
}

type DialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/** One record's fields in a dialog. It closes once `onSave` is done. */
export function RecordDialog({
    form,
    values,
    onSave,
    onOpenChange,
    ...dialog
}: DialogProps & {
    form: RecordForm;
    values?: RecordValues;
    onSave: (values: RecordValues) => void | Promise<void>;
}) {
    return (
        <FormDialog
            {...dialog}
            onOpenChange={onOpenChange}
            title={form.title}
            description={form.text}
        >
            <RecordFields
                form={form}
                initial={values}
                onSave={async next => {
                    await onSave(next);
                    onOpenChange(false);
                }}
            />
        </FormDialog>
    );
}

function RecordFields({
    form: { fields, submit },
    initial,
    onSave,
}: {
    form: RecordForm;
    initial?: RecordValues;
    onSave: (values: RecordValues) => Promise<void>;
}) {
    const { formik, filled } = useHealthRecordController({
        fields,
        initial,
        onSave,
    });

    return (
        <DialogForm
            formik={formik}
            submitLabel={submit}
            blocked={filled ? null : FILL_FIRST}
        >
            {fields.map(({ name, label, placeholder, type, options }) => {
                const shared = {
                    label,
                    placeholder,
                    className: DIALOG_FIELD,
                    field: formik.getFieldProps(name),
                    meta: formik.getFieldMeta(name),
                };
                if (type === "textarea")
                    return (
                        <TextareaField
                            key={name}
                            {...shared}
                            rows={2}
                            className={cn(
                                DIALOG_FIELD,
                                "**:data-[slot=textarea]:min-h-20",
                            )}
                            maxLength={NOTE_MAX}
                        />
                    );
                if (type === "text")
                    return (
                        <TextField
                            key={name}
                            {...shared}
                            autoComplete="off"
                            maxLength={TEXT_MAX}
                        />
                    );
                return (
                    <SelectField
                        key={name}
                        {...shared}
                        helpers={formik.getFieldHelpers(name)}
                        options={options ?? []}
                    />
                );
            })}
        </DialogForm>
    );
}
