"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type ChoicesValues = { choices: string[]; reason: string };

/**
 * A dialog that picks one or more options, such as conditions. `needsReason`
 * says when the choice also has to be explained.
 */
export function useChoicesController({
    initial,
    needsReason = () => false,
    onSave,
}: {
    initial: string[];
    needsReason?: (choices: string[]) => boolean;
    onSave: (values: string[], reason: string) => void | Promise<void>;
}) {
    const formik = useFormik<ChoicesValues>({
        initialValues: { choices: initial, reason: "" },
        validationSchema: Yup.object({
            choices: Yup.array().min(1, "Choose at least one"),
            reason: Yup.string()
                .trim()
                .when("choices", {
                    is: needsReason,
                    then: text => text.required("Enter the reason"),
                }),
        }),
        onSubmit: ({ choices, reason }) =>
            onSave(choices, needsReason(choices) ? reason.trim() : ""),
    });
    const { choices, reason } = formik.values;
    const asksReason = needsReason(choices);
    return {
        formik,
        asksReason,
        filled: choices.length > 0 && (!asksReason || reason.trim() !== ""),
        /** The choice differs, whatever order it was ticked in. */
        changed:
            choices.length !== initial.length ||
            choices.some(choice => !initial.includes(choice)),
    };
}
