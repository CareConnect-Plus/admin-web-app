"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SaveResult } from "@/features/clinical/lib/saving";
import { CLINICAL_NOTE_MAX } from "@/features/clinical/rules";

/**
 * One required clinical note: an incident sign off, a missed dose follow up, a
 * review's completion. The note clears only once it is saved. What the server
 * refused shows beside the field.
 */
export function useClinicalNoteController({
    min,
    requiredMessage,
    onSave,
}: {
    min: number;
    /** Said when the note is empty, such as "Enter a review note". */
    requiredMessage: string;
    onSave: (note: string) => Promise<SaveResult>;
}) {
    const formik = useFormik({
        initialValues: { note: "" },
        validationSchema: Yup.object({
            note: noteSchema(min, requiredMessage),
        }),
        onSubmit: async ({ note }, helpers) => {
            const result = await onSave(note.trim());
            if (result === "saved") helpers.resetForm();
            else if (result !== "kept")
                helpers.setFieldError("note", result.refused);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}

/** A required note of at least `min` characters, not counting the spaces around it. */
export const noteSchema = (min: number, requiredMessage: string) =>
    Yup.string()
        .trim()
        .required(requiredMessage)
        .min(min, `Write at least ${min} characters`)
        .max(CLINICAL_NOTE_MAX, `Use ${CLINICAL_NOTE_MAX} characters or fewer`);
