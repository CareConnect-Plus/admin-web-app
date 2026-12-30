"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { ReminderChannel } from "@/features/training/types";

export const REMINDER_MAX = 500; // ASSUMED: no contract yet

export type ReminderValues = { channels: string[]; message: string };

const schema = Yup.object({
    channels: Yup.array().min(1, "Choose at least one way to send it"),
    message: Yup.string().trim().required("Enter a message"),
});

/** Send compliance reminder. Clears itself once the (stubbed) request lands. */
export function useReminderController({
    onSend,
}: {
    onSend: (channels: ReminderChannel[], message: string) => Promise<void>;
}) {
    const formik = useFormik<ReminderValues>({
        initialValues: { channels: [], message: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            await onSend(
                values.channels as ReminderChannel[],
                values.message.trim(),
            );
            helpers.resetForm();
        },
    });
    return { formik, isLoading: formik.isSubmitting };
}
