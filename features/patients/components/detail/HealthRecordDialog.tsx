"use client";

import * as React from "react";

import { DateField } from "@/components/form/date-field";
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
    type RecordKind,
    type RecordValues,
} from "@/features/patients/hooks/useHealthRecordController";
import { toIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type RecordTarget = {
    kind: RecordKind;
    /** The record's id, or null to add one. */
    id: string | null;
    values?: RecordValues;
};

/**
 * Add or update a diagnosis, medication or allergy, or update mobility or
 * cognition (Figma nodes 4458:51787 to 4458:52101).
 */
export function HealthRecordDialog({
    target,
    open,
    onOpenChange,
    onSave,
    returnFocusTo,
}: {
    target: RecordTarget | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (target: RecordTarget, values: RecordValues) => Promise<void>;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
    if (!target) return null;
    const form = recordForm(target.kind, target.id === null);
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={form.title}
            description={form.text}
            returnFocusTo={returnFocusTo}
        >
            <RecordFields
                target={target}
                onSave={async values => {
                    await onSave(target, values);
                    onOpenChange(false);
                }}
            />
        </FormDialog>
    );
}

function RecordFields({
    target,
    onSave,
}: {
    target: RecordTarget;
    onSave: (values: RecordValues) => Promise<void>;
}) {
    const { fields, submit } = recordForm(target.kind, target.id === null);
    const { formik, filled } = useHealthRecordController({
        fields,
        initial: target.values,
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
                const picker = {
                    ...shared,
                    meta: formik.getFieldMeta(name),
                    helpers: formik.getFieldHelpers(name),
                };
                return type === "date" ? (
                    <DateField
                        key={name}
                        {...picker}
                        minDate="1900-01-01"
                        maxDate={toIsoDate(new Date())}
                        yearPicker
                    />
                ) : (
                    <SelectField
                        key={name}
                        {...picker}
                        options={options ?? []}
                    />
                );
            })}
        </DialogForm>
    );
}
