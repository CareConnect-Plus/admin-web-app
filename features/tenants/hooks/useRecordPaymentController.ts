"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { RecordPaymentInput } from "@/features/tenants/types";
import { toIsoDate } from "@/lib/format";

/** Today in Lagos. */
const today = () => toIsoDate(new Date());

const schema = Yup.object({
    paidOn: Yup.string()
        .nullable()
        .required("Choose the payment date")
        // ISO days compare as text.
        .test(
            "not-future",
            "Choose today or an earlier day",
            value => !value || value <= today(),
        ),
});

/**
 * Record Payment. What was typed stays until the dialog closes, because
 * `onSave` also resolves when nothing was recorded.
 */
export function useRecordPaymentController({
    onSave,
}: {
    onSave: (input: RecordPaymentInput) => Promise<void>;
}) {
    const formik = useFormik<{
        paidOn: string | null;
        note: string;
        /** Only asked for after a payment whose answer was lost. */
        checked: boolean;
    }>({
        initialValues: { paidOn: today(), note: "", checked: false },
        validationSchema: schema,
        onSubmit: async ({ paidOn, note }) => {
            if (!paidOn) return;
            await onSave({ paidOn, note: note.trim() || undefined });
        },
    });

    return { formik, today: today(), isLoading: formik.isSubmitting };
}
