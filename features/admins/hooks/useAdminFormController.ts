"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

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
 * and a role. `onSave` runs the (stubbed) request; reject to keep the dialog
 * open.
 */
export function useAdminFormController({
    initialValues,
    takenEmails,
    onSave,
}: {
    initialValues: AdminFormValues;
    /** Emails that already belong to an admin, lower case. */
    takenEmails: readonly string[];
    onSave: (input: AdminFormInput) => Promise<void>;
}) {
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
                .email("Enter an email address like name@example.com")
                // STUB: the server answers EMAIL_IN_USE instead.
                .notOneOf(takenEmails, "An admin already uses this email"),
            roleId: Yup.string().nullable().required("Choose a role"),
        }),
        onSubmit: ({ fullName, email, roleId }) => {
            if (!roleId) return;
            return onSave({
                fullName: fullName.trim(),
                email: email.trim().toLowerCase(),
                roleId,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
