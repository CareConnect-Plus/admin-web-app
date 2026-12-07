"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { authApi } from "@/features/auth/api/authApi";
import { useCompleteSignIn } from "@/features/auth/hooks/useCompleteSignIn";
import type { Challenge } from "@/features/auth/types";
import { MESSAGES, toApiClientError } from "@/lib/api/errors";

export const PASSWORD_RULE_MESSAGE =
    "Password must be at least 12 characters and include an uppercase letter, a lowercase letter, a number and a special character.";

export const LOCKED_MESSAGE =
    "Your account is locked after 3 failed sign in attempts. A Super Admin has been notified and can unlock it.";

/** Consecutive wrong credentials before the FRD locks the account. */
const MAX_ATTEMPTS = 3;

/** FRD F-AD-01: 12 or more characters, upper, lower, digit and special. */
function meetsPasswordRules(value: string) {
    return (
        value.length >= 12 &&
        /[A-Z]/.test(value) &&
        /[a-z]/.test(value) &&
        /\d/.test(value) &&
        /[^A-Za-z0-9]/.test(value)
    );
}

function wrongCredentialsMessage(attemptsLeft: number) {
    const attempts =
        attemptsLeft === 1 ? "1 attempt" : `${attemptsLeft} attempts`;
    return `Email or password is incorrect. You have ${attempts} left before your account is locked.`;
}

const schema = Yup.object({
    email: Yup.string()
        .trim()
        .required("Enter your email address")
        .email("Enter a valid email address")
        .max(254, "Email address must be 254 characters or fewer"),
    // Not trimmed: a space is a valid special character.
    password: Yup.string()
        .required("Enter your password")
        .test(
            "password-rules",
            PASSWORD_RULE_MESSAGE,
            value => !value || meetsPasswordRules(value),
        ),
});

export type SignInValues = Yup.InferType<typeof schema>;

type UseSignInControllerOptions = {
    /** Prefills the email, for example on "Use a different account". */
    initialEmail?: string;
    /** Called with the trimmed email and the code challenge. */
    onSuccess: (email: string, challenge: Challenge) => void;
};

/**
 * The credentials step: email and password through `authApi.login`. Usually
 * the server asks for a code, so it hands the challenge to the code step. A
 * trusted device can skip the code; then it finishes sign in here.
 */
export function useSignInController({
    initialEmail = "",
    onSuccess,
}: UseSignInControllerOptions) {
    const completeSignIn = useCompleteSignIn();
    const [serverError, setServerError] = React.useState<string | null>(null);
    // STUB: consecutive wrong credentials on this page, until feature 5 reads the server's count.
    const failures = React.useRef(0); // STUB:

    const formik = useFormik<SignInValues>({
        initialValues: { email: initialEmail, password: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setServerError(null);
            const email = values.email.trim();

            // STUB: once locked, every submit on this page stays locked.
            if (failures.current >= MAX_ATTEMPTS) {
                setServerError(LOCKED_MESSAGE); // STUB:
                return; // STUB:
            }

            try {
                const result = await authApi.login({
                    email,
                    password: values.password,
                });
                failures.current = 0; // STUB:
                if (result.status === "AUTHENTICATED" && result.session) {
                    await completeSignIn(email, result.session);
                    return;
                }
                if (result.status === "MFA_REQUIRED" && result.challenge) {
                    onSuccess(email, result.challenge);
                    return;
                }
                setServerError(MESSAGES.UNKNOWN);
            } catch (caught) {
                const error = toApiClientError(caught);
                if (error.code === "ACCOUNT_LOCKED") {
                    setServerError(LOCKED_MESSAGE);
                    return;
                }
                if (error.code === "INVALID_CREDENTIALS") {
                    failures.current += 1; // STUB:
                    setServerError(
                        failures.current >= MAX_ATTEMPTS // STUB:
                            ? LOCKED_MESSAGE
                            : wrongCredentialsMessage(
                                  MAX_ATTEMPTS - failures.current, // STUB:
                              ),
                    );
                    await helpers.setFieldValue("password", "", false);
                    await helpers.setFieldTouched("password", false, false);
                    return;
                }
                setServerError(error.message);
            }
        },
    });

    return { formik, isLoading: formik.isSubmitting, serverError };
}
