"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { ExtendRenewalInput } from "@/features/tenants/types";

const schema = Yup.object({
    renewalDate: Yup.string()
        .nullable()
        .required("Choose the new renewal date"),
    reason: Yup.string().nullable().required("Choose a reason"),
});

/** Extend Renewal. The calendar only offers days from `minDate` on. */
export function useExtendRenewalController({
    onSave,
}: {
    onSave: (input: ExtendRenewalInput) => Promise<void>;
}) {
    const formik = useFormik<{
        renewalDate: string | null;
        reason: string | null;
    }>({
        initialValues: { renewalDate: null, reason: null },
        validationSchema: schema,
        onSubmit: async ({ renewalDate, reason }, helpers) => {
            if (!renewalDate || !reason) return;
            await onSave({ renewalDate, reason });
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
