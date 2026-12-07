"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { authApi } from "@/features/auth/api/authApi";
import { useCompleteSignIn } from "@/features/auth/hooks/useCompleteSignIn";
import { MESSAGES, toApiClientError } from "@/lib/api/errors";

export const CODE_EXPIRED_MESSAGE =
    "Code expired. Please enter the current code from your authenticator app.";

export const CODE_WRONG_MESSAGE =
    "That code is not correct. Check your authenticator app and try again.";

const schema = Yup.object({
    code: Yup.string()
        .required("Enter the 6 digit code")
        .matches(/^\d{6}$/, "Enter all 6 digits"),
});

export type TotpValues = Yup.InferType<typeof schema>;

type UseVerifyTotpControllerOptions = {
    /** The email accepted on the credentials step. */
    email: string;
    /** The challenge id the login call returned. */
    challengeId: string;
};

/**
 * The code step: a 6 digit code through `authApi.verify`. On success it
 * finishes sign in. It does not navigate: `SignInScreen` owns the redirect
 * off `/sign-in`.
 */
export function useVerifyTotpController({
    email,
    challengeId,
}: UseVerifyTotpControllerOptions) {
    const completeSignIn = useCompleteSignIn();
    const [serverError, setServerError] = React.useState<string | null>(null);

    const formik = useFormik<TotpValues>({
        initialValues: { code: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setServerError(null);

            try {
                const result = await authApi.verify({
                    challengeId,
                    code: values.code,
                });
                if (result.status === "AUTHENTICATED" && result.session) {
                    await completeSignIn(email, result.session);
                    return;
                }
                setServerError(MESSAGES.UNKNOWN);
            } catch (caught) {
                const error = toApiClientError(caught);
                const message =
                    error.code === "CODE_EXPIRED"
                        ? CODE_EXPIRED_MESSAGE
                        : error.code === "INVALID_CODE"
                          ? CODE_WRONG_MESSAGE
                          : error.message;
                setServerError(message);
                await helpers.setFieldValue("code", "", false);
                await helpers.setFieldTouched("code", false, false);
            }
        },
    });

    return { formik, isLoading: formik.isSubmitting, serverError };
}
