"use client";

import type * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import {
    PASSWORD_RULE_MESSAGE,
    meetsPasswordRules,
} from "@/features/auth/hooks/useSignInController";
import { changePasswordStub } from "@/features/profile/stubs/profile";
import { notify } from "@/lib/notify";

const schema = Yup.object({
    // Passwords are never trimmed: a space is a valid character.
    currentPassword: Yup.string().required("Enter your current password"),
    newPassword: Yup.string()
        .required("Enter a new password")
        .test(
            "password-rules",
            PASSWORD_RULE_MESSAGE,
            value => !value || meetsPasswordRules(value),
        )
        .notOneOf(
            [Yup.ref("currentPassword")],
            "Choose a password that is different from your current one",
        ),
    confirmPassword: Yup.string()
        .required("Confirm your new password")
        .oneOf([Yup.ref("newPassword")], "The passwords do not match"),
});

export type ChangePasswordValues = Yup.InferType<typeof schema>;

/** Changing your own password (spec 0033 AC-4). */
export function useChangePasswordController() {
    const formik = useFormik<ChangePasswordValues>({
        initialValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        },
        validationSchema: schema,
        onSubmit: async (_values, { resetForm }) => {
            await changePasswordStub(); // STUB: becomes the change password mutation.
            resetForm();
            notify.success("Password updated");
        },
    });

    /**
     * Leaving a field shows its error only once something is typed. This card
     * is optional, and an error appearing between the press and release of a
     * click moves the page, so the click elsewhere was lost.
     */
    const fieldProps = (name: keyof typeof formik.values) => {
        const field = formik.getFieldProps(name);
        return {
            ...field,
            onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
                if (formik.dirty) field.onBlur(event);
            },
        };
    };

    return { formik, fieldProps, isLoading: formik.isSubmitting };
}
