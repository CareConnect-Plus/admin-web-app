"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { authApi } from "@/features/auth/api/authApi";
import { useCompleteSignIn } from "@/features/auth/hooks/useCompleteSignIn";
import { logDevCode } from "@/features/auth/challenge";
import type { Challenge } from "@/features/auth/types";
import { MESSAGES, toApiClientError } from "@/lib/api/errors";
import type { Portal } from "@/lib/api/types";

export const PASSWORD_RULE_MESSAGE =
    "Password must be at least 12 characters and include an uppercase letter, a lowercase letter, a number and a special character.";

export const WRONG_CREDENTIALS_MESSAGE = "Email or password is incorrect.";

export const LOCKED_MESSAGE =
    "Too many failed sign in attempts. Your account is locked for 15 minutes. Please try again later.";

export const ACCOUNT_DISABLED_MESSAGE =
    "Your account has been disabled. Contact your administrator.";

export const ORGANISATION_SUSPENDED_MESSAGE =
    "Your organisation's access has been suspended. Contact CareConnect support.";

export const ORGANISATION_REQUIRED_MESSAGE =
    "Your email belongs to more than one organisation. Contact your administrator to sign in.";

/** The login error codes and their copy (spec 0002 AC-5 to AC-7). */
const LOGIN_ERRORS: Record<string, string> = {
    INVALID_CREDENTIALS: WRONG_CREDENTIALS_MESSAGE,
    TOO_MANY_ATTEMPTS: LOCKED_MESSAGE,
    ACCOUNT_DISABLED: ACCOUNT_DISABLED_MESSAGE,
    ORGANISATION_SUSPENDED: ORGANISATION_SUSPENDED_MESSAGE,
    ORGANISATION_REQUIRED: ORGANISATION_REQUIRED_MESSAGE,
};

/** FRD F-AD-01: 12 or more characters, upper, lower, digit and special. */
export function meetsPasswordRules(value: string) {
    return (
        value.length >= 12 &&
        /[A-Z]/.test(value) &&
        /[a-z]/.test(value) &&
        /\d/.test(value) &&
        /[^A-Za-z0-9]/.test(value)
    );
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
    rememberDevice: Yup.boolean().required(),
});

export type SignInValues = Yup.InferType<typeof schema>;

type UseSignInControllerOptions = {
    /** Which portal this sign in route belongs to; sent with the login. */
    portal: Portal;
    /** Prefills the email, for example on coming back from the code step. */
    initialEmail?: string;
    /** Keeps "Remember for 30 days" as it was on coming back. */
    initialRememberDevice?: boolean;
    /** An alert to show on arrival, set when the code step ended (AC-12). */
    initialError?: string | null;
    /** Called with the trimmed email, the remember choice and the challenge. */
    onChallenge: (
        email: string,
        rememberDevice: boolean,
        challenge: Challenge,
    ) => void;
};

/**
 * The credentials step: email and password through `authApi.login`. The
 * server alone decides lockout (spec 0002 AC-5, AC-6). Usually it asks for a
 * code, so the challenge goes to the code step. A trusted device can skip the
 * code; then sign in finishes here (AC-8).
 */
export function useSignInController({
    portal,
    initialEmail = "",
    initialRememberDevice = false,
    initialError = null,
    onChallenge,
}: UseSignInControllerOptions) {
    const completeSignIn = useCompleteSignIn();
    const [serverError, setServerError] = React.useState<string | null>(
        initialError,
    );
    // A login answer that lands after this step has gone is dropped (AC-15a).
    const mounted = React.useRef(true);
    React.useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const formik = useFormik<SignInValues>({
        initialValues: {
            email: initialEmail,
            password: "",
            rememberDevice: initialRememberDevice,
        },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setServerError(null);
            const email = values.email.trim();

            try {
                const result = await authApi.login({
                    email,
                    password: values.password,
                    portal,
                    rememberDevice: values.rememberDevice,
                });
                if (!mounted.current) return;
                if (result.status === "AUTHENTICATED" && result.session) {
                    await completeSignIn(email, result.session);
                    return;
                }
                if (result.status === "MFA_REQUIRED" && result.challenge) {
                    logDevCode(result.challenge);
                    onChallenge(email, values.rememberDevice, result.challenge);
                    return;
                }
                setServerError(MESSAGES.UNKNOWN);
            } catch (caught) {
                if (!mounted.current) return;
                const error = toApiClientError(caught);
                setServerError(LOGIN_ERRORS[error.code] ?? error.message);
                if (error.code === "INVALID_CREDENTIALS") {
                    await helpers.setFieldValue("password", "", false);
                    await helpers.setFieldTouched("password", false, false);
                }
            }
        },
    });

    return { formik, isLoading: formik.isSubmitting, serverError };
}
