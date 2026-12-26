"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { messageSchema } from "@/features/communication/hooks/useSendMessageController";

export type NewMessageValues = { recipientId: string; text: string };

/**
 * The New Message panel (spec 0015): one recipient and a message, both
 * required. `onSend` runs the (stubbed) request; reject to keep the draft.
 */
export function useNewMessageController({
    onSend,
}: {
    onSend: (recipientId: string, text: string) => Promise<void>;
}) {
    const formik = useFormik<NewMessageValues>({
        initialValues: { recipientId: "", text: "" },
        validationSchema: Yup.object({
            recipientId: Yup.string().required("Choose a recipient"),
            text: messageSchema,
        }),
        validateOnBlur: false,
        onSubmit: async (values, helpers) => {
            await onSend(values.recipientId, values.text.trim());
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
