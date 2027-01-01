"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { matchesPhrase } from "@/components/patterns/dialogs";
import type { TenantStatusInput } from "@/features/tenants/types";

export const DETAILS_MAX = 500; // ASSUMED: the contract gives no limit

/**
 * Suspend Tenant, or Deactivate Tenant when `confirmName` is given: that also
 * asks for a type, and for this name to be typed.
 */
export function useEndAccessController({
    confirmName,
    onSave,
}: {
    confirmName: string | null;
    onSave: (input: TenantStatusInput) => Promise<void>;
}) {
    const formik = useFormik<{
        type: string | null;
        reason: string | null;
        details: string;
        typedName: string;
    }>({
        initialValues: { type: null, reason: null, details: "", typedName: "" },
        validationSchema: Yup.object({
            type:
                confirmName !== null
                    ? Yup.string().nullable().required("Choose a type")
                    : Yup.string().nullable(),
            reason: Yup.string().nullable().required("Choose a reason"),
            typedName: Yup.string().test(
                "matches",
                "Type the tenant's name as it is shown",
                value =>
                    confirmName === null ||
                    matchesPhrase(value ?? "", confirmName),
            ),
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

    const nameMatches =
        confirmName === null ||
        matchesPhrase(formik.values.typedName, confirmName);

    return { formik, nameMatches, isLoading: formik.isSubmitting };
}
