"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SaveResult } from "@/lib/saving";

export type TicketNoteValues = { note: string };

/**
 * One required note with length limits: the Resolve Ticket resolution note
 * and the Message requester box. `onSave` gets the trimmed text. The form
 * clears only once it is saved, and what the server refused shows beside the
 * field.
 */
export function useTicketNoteController({
    min = 0,
    max,
    requiredMessage,
    onSave,
}: {
    min?: number;
    max: number;
    requiredMessage: string;
    onSave: (note: string) => Promise<SaveResult>;
}) {
    const schema = Yup.object({
        note: Yup.string()
            .trim()
            .required(requiredMessage)
            .min(min, `Enter at least ${min} characters`)
            .max(max, `Use ${max} characters or fewer`),
    });

    const formik = useFormik<TicketNoteValues>({
        initialValues: { note: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            const result = await onSave(values.note.trim());
            if (result === "saved") helpers.resetForm();
            else if (result !== "kept")
                helpers.setFieldError("note", result.refused);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
