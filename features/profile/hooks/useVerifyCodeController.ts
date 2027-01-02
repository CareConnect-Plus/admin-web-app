"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormik } from "formik";

import {
    useResendCode,
    type CodeStepCall,
} from "@/features/auth/hooks/useResendCode";
import {
    CODE_EXPIRED_MESSAGE,
    wrongCodeMessage,
} from "@/features/auth/hooks/useVerifyTotpController";
import type { Challenge } from "@/features/auth/types";
import {
    profileMutations,
    readProfile,
} from "@/features/profile/api/profileQueries";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

export const CODE_LENGTH = 6;

export type VerifyCodeOptions = {
    challenge: Challenge;
    /** What the code turns two-factor authentication to. */
    enabled: boolean;
    /** A resend gave a new challenge, which replaces this one. */
    onChallenge: (challenge: Challenge) => void;
    onVerified: () => void;
    /** The code can no longer be used; a new request is needed. */
    onEnd: () => void;
};

/** The emailed code (spec 0033 AC-5, AC-6). */
export function useVerifyCodeController({
    challenge,
    enabled,
    onChallenge,
    onVerified,
    onEnd,
}: VerifyCodeOptions) {
    const queryClient = useQueryClient();
    const verifying = useMutation(
        profileMutations.verifyMfaChange(queryClient),
    );
    const inFlightRef = React.useRef<CodeStepCall>(null);
    // False once the dialog has closed, so a late answer changes nothing.
    const openRef = React.useRef(true);
    React.useEffect(() => {
        openRef.current = true;
        return () => {
            openRef.current = false;
        };
    }, []);

    const formik = useFormik({
        initialValues: { code: "" },
        // The only error is a refused code; typing again clears it.
        validateOnBlur: false,
        onSubmit: async ({ code }, helpers) => {
            if (code.length < CODE_LENGTH || inFlightRef.current) return;
            inFlightRef.current = "verify";
            const refuse = async (message: string) => {
                await helpers.setFieldValue("code", "", false);
                helpers.setFieldError("code", message);
            };
            try {
                await verifying.mutateAsync({
                    challengeId: challenge.challengeId,
                    code,
                });
                onVerified();
            } catch (caught) {
                const error = toApiClientError(caught);
                if (error.code === "SESSION_ENDED") return; // Has its own toast.
                if (error.code === "INVALID_CODE") {
                    await refuse(
                        wrongCodeMessage(error.details?.attemptsRemaining),
                    );
                } else if (
                    error.code === "CODE_EXPIRED" &&
                    challenge.resendsRemaining > 0
                ) {
                    await refuse(CODE_EXPIRED_MESSAGE);
                } else if (
                    error.code === "CODE_EXPIRED" ||
                    error.code === "CHALLENGE_INVALID" ||
                    error.code === "TOO_MANY_ATTEMPTS"
                ) {
                    onEnd();
                } else if (
                    (await readProfile(queryClient))?.mfaEnabled === enabled
                ) {
                    onVerified();
                } else {
                    helpers.setFieldError("code", error.message);
                }
            } finally {
                inFlightRef.current = null;
            }
        },
    });

    const { canResend, secondsLeft, isResending, resend } = useResendCode({
        challenge,
        inFlightRef,
        isCurrent: () => openRef.current,
        onResent: next => {
            onChallenge(next);
            formik.resetForm();
            notify.success("We sent you a new code");
        },
        onEnd,
        onError: message => notify.error(message),
    });

    return {
        formik,
        isLoading: formik.isSubmitting,
        canResend,
        secondsLeft,
        isResending,
        resend,
    };
}
