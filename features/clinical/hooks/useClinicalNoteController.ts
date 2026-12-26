"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type ClinicalNoteValues = { note: string };

/**
 * One required clinical note: an incident sign off, an interaction
 * acknowledgement, a missed dose follow up. `onSave` runs the (stubbed)
 * request; reject to keep the note. The form resets once it resolves.
 */
export function useClinicalNoteController({
    min,
    max,
    requiredMessage,
    onSave,
}: {
    min: number;
    max: number;
    /** Said when the note is empty, such as "Enter a review note". */
    requiredMessage: string;
    onSave: (note: string) => Promise<void>;
}) {
    const formik = useFormik<ClinicalNoteValues>({
        initialValues: { note: "" },
        validationSchema: Yup.object({
            note: Yup.string()
                .trim()
                .required(requiredMessage)
                .min(min, `Write at least ${min} characters`)
                .max(max, `Use ${max} characters or fewer`),
        }),
        onSubmit: async (values, helpers) => {
            await onSave(values.note.trim());
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
