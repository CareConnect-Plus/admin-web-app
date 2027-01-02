"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { ReminderChannel, ReminderInput } from "@/features/training/types";
import type { SaveResult } from "@/lib/saving";

export const REMINDER_MAX = 500; // ASSUMED: the contract has no limit

export type ReminderValues = { channels: string[]; message: string };

const schema = Yup.object({
    channels: Yup.array().min(1, "Choose at least one way to send it"),
    message: Yup.string().trim().required("Enter a message"),
});

/** Send compliance reminder. Clears itself only once it was sent. */
export function useReminderController({
    onSend,
}: {
    onSend: (input: ReminderInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<ReminderValues>({
        initialValues: { channels: [], message: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            const result = await onSend({
                channels: values.channels as ReminderChannel[],
                message: values.message.trim(),
            });
            if (result === "saved") helpers.resetForm();
            else if (typeof result === "object")
                helpers.setFieldError("message", result.refused);
        },
    });
    return { formik, isLoading: formik.isSubmitting };
}
