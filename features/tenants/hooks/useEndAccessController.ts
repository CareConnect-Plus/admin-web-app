"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { TenantStatusInput } from "@/features/tenants/types";

export const DETAILS_MAX = 500; // ASSUMED: the contract gives no limit

/** Suspend Tenant, or Deactivate Tenant when `withType` also asks for a type. */
export function useEndAccessController({
    withType,
    onSave,
}: {
    withType: boolean;
    onSave: (input: TenantStatusInput) => Promise<void>;
}) {
    const formik = useFormik<{
        type: string | null;
        reason: string | null;
        details: string;
    }>({
        initialValues: { type: null, reason: null, details: "" },
        validationSchema: Yup.object({
            type: withType
                ? Yup.string().nullable().required("Choose a type")
                : Yup.string().nullable(),
            reason: Yup.string().nullable().required("Choose a reason"),
        }),
        onSubmit: async ({ type, reason, details }, helpers) => {
            await onSave({
                type: type ?? undefined,
                reason: reason ?? undefined,
                details: details.trim() || undefined,
            });
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
