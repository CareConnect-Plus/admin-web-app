"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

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
    /** Called with the trimmed email once the credentials are accepted. */
    onSuccess: (email: string) => void;
};

/**
 * The credentials step: email and password, then hand over to the code step.
 * There is no API yet, so `onSubmit` checks fixed test values. Every such
 * line is marked `STUB:`; replace them with the real call when it lands.
 */
export function useSignInController({
    initialEmail = "",
    onSuccess,
}: UseSignInControllerOptions) {
    const [serverError, setServerError] = React.useState<string | null>(null);
    // Consecutive wrong credentials on this page. Later the API returns this.
    const failures = React.useRef(0);

    const formik = useFormik<SignInValues>({
        initialValues: { email: initialEmail, password: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setServerError(null);
            const email = values.email.trim();

            // STUB: this test email is always locked; it does not add to the count.
            if (email.toLowerCase() === "locked@careconnect.test") {
                setServerError(LOCKED_MESSAGE);
                return;
            }

            // STUB: once locked, every submit on this page stays locked.
            if (failures.current >= MAX_ATTEMPTS) {
                setServerError(LOCKED_MESSAGE);
                return;
            }

            // STUB: this test password is always wrong.
            if (values.password === "Wrong-Pass-123!") {
                failures.current += 1;
                setServerError(
                    failures.current >= MAX_ATTEMPTS
                        ? LOCKED_MESSAGE
                        : wrongCredentialsMessage(
                              MAX_ATTEMPTS - failures.current,
                          ),
                );
                await helpers.setFieldValue("password", "", false);
                await helpers.setFieldTouched("password", false, false);
                return;
            }

            failures.current = 0;
            onSuccess(email);
        },
    });

    return { formik, isLoading: formik.isSubmitting, serverError };
}
