"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { authApi } from "@/features/auth/api/authApi";
import { useCompleteSignIn } from "@/features/auth/hooks/useCompleteSignIn";
import {
    CHALLENGE_INVALID_MESSAGE,
    type CodeStepCall,
} from "@/features/auth/hooks/useResendCode";
import { MESSAGES, toApiClientError } from "@/lib/api/errors";

export const CODE_EXPIRED_MESSAGE =
    "This code has expired. Request a new code below.";

export const CODE_WRONG_FALLBACK_MESSAGE =
    "That code is not correct. Check your email and try again.";

export const TOO_MANY_CODES_MESSAGE =
    "Too many incorrect codes. Please sign in again.";

export const ACCOUNT_UNAVAILABLE_MESSAGE =
    "Your account is no longer available. Contact your administrator.";

/** "That code is not correct. You have N attempts left." (AC-11). */
export function wrongCodeMessage(attemptsRemaining: unknown): string {
    if (typeof attemptsRemaining !== "number" || attemptsRemaining < 0) {
        return CODE_WRONG_FALLBACK_MESSAGE;
    }
    const attempts =
        attemptsRemaining === 1 ? "1 attempt" : `${attemptsRemaining} attempts`;
    return `That code is not correct. You have ${attempts} left.`;
}

/** Verify errors that end the challenge (AC-12). Keyed for this endpoint only. */
const ENDING_ERRORS: Record<string, string> = {
    CHALLENGE_INVALID: CHALLENGE_INVALID_MESSAGE,
    TOO_MANY_ATTEMPTS: TOO_MANY_CODES_MESSAGE,
    ACCOUNT_UNAVAILABLE: ACCOUNT_UNAVAILABLE_MESSAGE,
};

const schema = Yup.object({
    code: Yup.string()
        .required("Enter the 6 digit code")
        .matches(/^\d{6}$/, "Enter all 6 digits"),
});

export type TotpValues = Yup.InferType<typeof schema>;

type UseVerifyTotpControllerOptions = {
    /** The email accepted on the credentials step. */
    email: string;
    /** The current challenge; replaced by a resend. */
    challengeId: string;
    /** Shared with the resend hook, so the two never run together. */
    inFlightRef: React.RefObject<CodeStepCall>;
    /** False once the admin has left this challenge (AC-15a). */
    isCurrent: (challengeId: string) => boolean;
    /** The challenge is over; back to the credentials step with this alert. */
    onEnd: (message: string) => void;
    /** Called as a submit starts, to clear the resend notice. */
    onSubmitStart?: () => void;
};

/**
 * The code step: the emailed 6 digit code through `authApi.verify`. On
 * success it finishes sign in; `SignInScreen` then owns the redirect off the
 * sign in route.
 */
export function useVerifyTotpController({
    email,
    challengeId,
    inFlightRef,
    isCurrent,
    onEnd,
    onSubmitStart,
}: UseVerifyTotpControllerOptions) {
    const completeSignIn = useCompleteSignIn();
    const [serverError, setServerError] = React.useState<string | null>(null);

    const formik = useFormik<TotpValues>({
        initialValues: { code: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            // A resend is running: its new code makes this one stale.
            if (inFlightRef.current) return;
            const sentFor = challengeId;
            inFlightRef.current = "verify";
            setServerError(null);
            onSubmitStart?.();

            try {
                const result = await authApi.verify({
                    challengeId: sentFor,
                    code: values.code,
                });
                if (!isCurrent(sentFor)) return;
                if (result.status === "AUTHENTICATED" && result.session) {
                    await completeSignIn(email, result.session);
                    return;
                }
                setServerError(MESSAGES.UNKNOWN);
            } catch (caught) {
                if (!isCurrent(sentFor)) return;
                const error = toApiClientError(caught);
                const ending = ENDING_ERRORS[error.code];
                if (ending) {
                    onEnd(ending);
                    return;
                }
                if (error.code === "INVALID_CODE") {
                    setServerError(
                        wrongCodeMessage(error.details?.attemptsRemaining),
                    );
                } else if (error.code === "CODE_EXPIRED") {
                    setServerError(CODE_EXPIRED_MESSAGE);
                } else {
                    setServerError(error.message);
                    return;
                }
                await helpers.setFieldValue("code", "", false);
                await helpers.setFieldTouched("code", false, false);
            } finally {
                if (inFlightRef.current === "verify")
                    inFlightRef.current = null;
            }
        },
    });

    return {
        formik,
        isLoading: formik.isSubmitting,
        serverError,
        setServerError,
    };
}
