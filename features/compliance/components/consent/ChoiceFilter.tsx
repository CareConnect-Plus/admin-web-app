"use client";

import type { FormikProps } from "formik";

import { RadioGroupField } from "@/components/form/radio-group-field";

const ALL = "ALL";

/**
 * One choice from a short list, or All. All is null in the form, so it stays out
 * of the address and is never sent.
 */
export function ChoiceFilter<Values>({
    formik,
    name,
    label,
    allLabel,
    labels,
}: {
    formik: FormikProps<Values>;
    name: keyof Values & string;
    label: string;
    /** Such as "All methods". */
    allLabel: string;
    labels: Readonly<Record<string, string>>;
}) {
    const field = formik.getFieldProps<string | null>(name);
    const helpers = formik.getFieldHelpers<string | null>(name);
    return (
        <RadioGroupField
            label={label}
            options={[
                { value: ALL, label: allLabel },
                ...Object.entries(labels).map(([value, text]) => ({
                    value,
                    label: text,
                })),
            ]}
            field={{ ...field, value: field.value ?? ALL }}
            meta={formik.getFieldMeta<string | null>(name)}
            helpers={{
                ...helpers,
                setValue: next => helpers.setValue(next === ALL ? null : next),
            }}
        />
    );
}
