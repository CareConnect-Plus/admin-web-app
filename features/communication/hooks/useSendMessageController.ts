"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { MESSAGE_MAX } from "@/features/communication/stubs/messages";

export type SendMessageValues = { text: string };

export const messageSchema = Yup.string()
    .trim()
    .required("Write a message first")
    .max(MESSAGE_MAX, `Use ${MESSAGE_MAX} characters or fewer`);

/**
 * The thread composer (spec 0015). `onSend` runs the (stubbed) request;
 * reject to keep the text. The composer clears once it resolves.
 */
export function useSendMessageController({
    onSend,
}: {
    onSend: (text: string) => Promise<void>;
}) {
    const formik = useFormik<SendMessageValues>({
        initialValues: { text: "" },
        validationSchema: Yup.object({ text: messageSchema }),
        // An empty Enter should not shout; the error shows once it is sent.
        validateOnBlur: false,
        onSubmit: async (values, helpers) => {
            await onSend(values.text.trim());
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
