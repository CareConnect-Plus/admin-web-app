"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { ADMIN_REFUSALS } from "@/features/admins/rules";
import { fieldOf } from "@/features/staff/lib/refusals";
import type { SaveResult } from "@/lib/saving";

export type AdminFormValues = {
    fullName: string;
    email: string;
    roleId: string | null;
};

export type AdminFormInput = AdminFormValues & { roleId: string };

export const EMPTY_ADMIN_FORM: AdminFormValues = {
    fullName: "",
    email: "",
    roleId: null,
};

/** ASSUMED: the contract sets no limit; the same as staff names (spec 0012). */
const NAME_MAX = 120;

/**
 * Add Admin and Edit Admin (spec 0028): a name, an email no other admin uses
 * and a role. What the API refuses shows beside its field, or in `formError`,
 * and everything typed stays.
 */
export function useAdminFormController({
    initialValues,
    takenEmails,
    onSave,
}: {
    initialValues: AdminFormValues;
    /** STUB: the tenant portal only. The platform's API answers EMAIL_IN_USE. */
    takenEmails: readonly string[];
    onSave: (input: AdminFormInput) => Promise<SaveResult>;
}) {
    /** A refusal no single field owns. */
    const [formError, setFormError] = React.useState<string | null>(null);
    const formik = useFormik<AdminFormValues>({
        initialValues,
        enableReinitialize: true,
        validationSchema: Yup.object({
            fullName: Yup.string()
                .trim()
                .required("Enter the admin’s full name")
                .max(NAME_MAX, `Use ${NAME_MAX} characters or fewer`),
            email: Yup.string()
                .trim()
                .lowercase()
                .required("Enter an email address")
                .email(ADMIN_REFUSALS.INVALID_EMAIL.message)
                .notOneOf(takenEmails, ADMIN_REFUSALS.EMAIL_IN_USE.message),
            roleId: Yup.string().nullable().required("Choose a role"),
        }),
        onReset: () => setFormError(null),
        onSubmit: async ({ fullName, email, roleId }, helpers) => {
            if (!roleId) return;
            setFormError(null);
            const result = await onSave({
                fullName: fullName.trim(),
                email: email.trim().toLowerCase(),
                roleId,
            });
            if (typeof result !== "object") return;
            const field = fieldOf(ADMIN_REFUSALS, result.refused);
            if (field) helpers.setFieldError(field, result.refused);
            else setFormError(result.refused);
        },
    });

    return { formik, formError, isLoading: formik.isSubmitting };
}
