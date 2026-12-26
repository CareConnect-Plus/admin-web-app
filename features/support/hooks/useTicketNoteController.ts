"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type TicketNoteValues = { note: string };

/**
 * One required note with length limits: the Resolve Ticket resolution note
 * and the Message requester box. `onSave` gets the trimmed text and runs the
 * (stubbed) request; the form clears once it resolves, and stays as it is when
 * it rejects.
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
    onSave: (note: string) => Promise<void>;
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
            await onSave(values.note.trim());
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
