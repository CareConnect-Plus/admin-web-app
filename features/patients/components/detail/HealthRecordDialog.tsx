"use client";

import * as React from "react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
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
    /** Ask for mobility and cognition together. */
    askBoth?: boolean;
    /** The record as it was when the dialog opened, to spot a clash. */
    before?: object;
    /** Changes when the dialog starts again from a newer record. */
    turn?: number;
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
    onSave: SaveRecord<[RecordTarget, RecordValues]>;
}) {
    if (!target) return null;
    return (
        <RecordDialog
            {...dialog}
            form={recordForm(target.kind, target.id === null, target)}
            values={target.values}
            turn={target.turn}
            onSave={values => onSave(target, values)}
        />
    );
}

/** Resolves to false to keep the dialog open with nothing saved. */
type SaveRecord<Args extends unknown[]> = (
    ...args: Args
) => void | Promise<void | boolean>;

type DialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
    /** A dialog that can open on top of this one. */
    nested?: React.ReactNode;
};

/** One record's fields in a dialog. It closes once `onSave` is done. */
export function RecordDialog({
    form,
    values,
    onSave,
    turn,
    nested,
    onOpenChange,
    ...dialog
}: DialogProps & {
    form: RecordForm;
    values?: RecordValues;
    turn?: number;
    onSave: SaveRecord<[RecordValues]>;
}) {
    return (
        <FormDialog
            {...dialog}
            onOpenChange={onOpenChange}
            title={form.title}
            description={form.text}
        >
            <RecordFields
                key={turn}
                form={form}
                initial={values}
                onSave={async next => {
                    if ((await onSave(next)) !== false) onOpenChange(false);
                }}
            />
            {nested}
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
    const { formik, filled, shown } = useHealthRecordController({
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
            {shown.map(({ name, label, placeholder, type, options, hint }) => {
                const shared = {
                    label,
                    hint,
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
                const helpers = formik.getFieldHelpers(name);
                if (type === "days")
                    return (
                        <CheckboxGroupField
                            key={name}
                            label={label}
                            columns={2}
                            options={options ?? []}
                            className={DIALOG_FIELD}
                            field={{
                                ...formik.getFieldProps(name),
                                value: (formik.values[name] ?? "")
                                    .split(",")
                                    .filter(Boolean),
                            }}
                            meta={{
                                ...formik.getFieldMeta(name),
                                value: [],
                                initialValue: [],
                            }}
                            helpers={{
                                setError: helpers.setError,
                                // Saving shows what is missing. Between two
                                // ticks the message would move the centred
                                // dialog, and the second click would miss.
                                setTouched: async () => {},
                                setValue: async next => {
                                    await helpers.setValue(next.join(","));
                                },
                            }}
                        />
                    );
                const current = initial?.[name];
                return (
                    <SelectField
                        key={name}
                        {...shared}
                        helpers={helpers}
                        // A value already on the record stays a choice.
                        options={
                            !current || options?.some(o => o.value === current)
                                ? (options ?? [])
                                : [
                                      ...(options ?? []),
                                      { value: current, label: current },
                                  ]
                        }
                    />
                );
            })}
        </DialogForm>
    );
}
