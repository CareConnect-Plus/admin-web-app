"use client";

import type * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormik } from "formik";
import * as Yup from "yup";

import {
    PASSWORD_RULE_MESSAGE,
    meetsPasswordRules,
} from "@/features/auth/hooks/useSignInController";
import {
    profileKeys,
    profileMutations,
} from "@/features/profile/api/profileQueries";
import type { ChangePasswordInput } from "@/features/profile/types";
import { toApiClientError } from "@/lib/api/errors";
import { LIMITS } from "@/lib/limits";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";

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
        .max(
            LIMITS.password.max,
            `Password must be ${LIMITS.password.max} characters or fewer`,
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

/** The field each refusal belongs to. */
const REFUSED_FIELDS: Record<string, keyof ChangePasswordInput> = {
    INCORRECT_PASSWORD: "currentPassword",
    PASSWORDS_DO_NOT_MATCH: "confirmPassword",
    WEAK_PASSWORD: "newPassword",
    PASSWORD_REUSED: "newPassword",
};

/** Changing your own password (spec 0033 AC-4). */
export function useChangePasswordController() {
    const queryClient = useQueryClient();
    const changing = useMutation(profileMutations.changePassword(queryClient));
    const formik = useFormik<ChangePasswordValues>({
        initialValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            let field: keyof ChangePasswordInput = "newPassword";
            const result = await sendOnce(
                () =>
                    changing.mutateAsync(values).catch((thrown: unknown) => {
                        field =
                            REFUSED_FIELDS[toApiClientError(thrown).code] ??
                            field;
                        throw thrown;
                    }),
                () =>
                    void queryClient.invalidateQueries({
                        queryKey: profileKeys.logins(),
                    }),
                {
                    onLost: () =>
                        notify.error(
                            "We could not confirm your password was changed",
                            "The new one may already work. Sign out and try it before changing it again.",
                        ),
                },
            );
            if (result === "kept") return;
            if (result !== "saved") {
                helpers.setFieldTouched(field, true, false);
                helpers.setFieldError(field, result.refused);
                return;
            }
            helpers.resetForm();
            notify.success(
                "Password updated",
                "Your other devices have been signed out.",
            );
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
