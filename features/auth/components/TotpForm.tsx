"use client";

import * as React from "react";
import { ArrowLeftIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { OtpField } from "@/components/form/otp-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    type CodeStepCall,
    useResendCode,
} from "@/features/auth/hooks/useResendCode";
import { useVerifyTotpController } from "@/features/auth/hooks/useVerifyTotpController";
import type { Challenge } from "@/features/auth/types";

type TotpFormProps = {
    email: string;
    challenge: Challenge;
    /** False once the admin has left this challenge. */
    isCurrent: (challengeId: string) => boolean;
    /** A resend replaced the challenge. */
    onChallengeChange: (challenge: Challenge) => void;
    /** Back to the credentials step, with an alert when the challenge ended. */
    onBack: (message: string | null) => void;
};

/** "m:ss", for the resend countdown. */
function formatCountdown(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Step 2: the 6 digit code from the email (Figma `4052:17044`), with resend
 * and the way back to the credentials step.
 */
export function TotpForm({
    email,
    challenge,
    isCurrent,
    onChallengeChange,
    onBack,
}: TotpFormProps) {
    // Verify and resend share this, so they never run at the same time.
    const inFlightRef = React.useRef<CodeStepCall>(null);
    const onEnd = React.useCallback(
        (message: string) => onBack(message),
        [onBack],
    );

    const clearNoticeRef = React.useRef<() => void>(() => undefined);
    const { formik, isLoading, serverError, setServerError } =
        useVerifyTotpController({
            email,
            challengeId: challenge.challengeId,
            inFlightRef,
            isCurrent,
            onEnd,
            onSubmitStart: () => clearNoticeRef.current(),
        });

    const handleResent = React.useCallback(
        (next: Challenge) => {
            setServerError(null);
            void formik.setFieldValue("code", "", false);
            void formik.setFieldTouched("code", false, false);
            onChallengeChange(next);
        },
        // formik's helpers are stable; the object is not.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [onChallengeChange, setServerError],
    );

    const resend = useResendCode({
        challenge,
        inFlightRef,
        isCurrent,
        onResent: handleResent,
        onEnd,
        onError: setServerError,
    });
    React.useEffect(() => {
        clearNoticeRef.current = resend.clearNotice;
    }, [resend.clearNotice]);

    const otpRef = React.useRef<HTMLDivElement>(null);
    // The auto submit skips Form's own guard, so it keeps its own.
    const autoSubmitting = React.useRef(false);
    const { isSubmitting } = formik;

    // On arrival, once each submit settles (an expired or wrong code clears
    // the slots), and after a resend, focus the first slot.
    React.useEffect(() => {
        if (isSubmitting) return;
        otpRef.current
            ?.querySelector<HTMLInputElement>('[data-slot="otp-slot"]')
            ?.focus();
    }, [serverError, isSubmitting, resend.resendCount]);

    // Resend and Back leave the code as it is, so a mouse press on them must
    // not blur the code row: the blur would show "Enter the 6 digit code",
    // push the button down, and lose the click. Keyboard focus is unchanged.
    const keepCodeFocus = (event: React.MouseEvent) => event.preventDefault();

    const handleComplete = async (code: string) => {
        if (
            formik.isSubmitting ||
            autoSubmitting.current ||
            inFlightRef.current
        )
            return;
        autoSubmitting.current = true;
        try {
            // Wait for the value to land so the submit sees all 6 digits.
            await formik.setFieldValue("code", code);
            await formik.submitForm();
        } finally {
            autoSubmitting.current = false;
        }
    };

    return (
        <div className="flex w-full flex-col items-center gap-8">
            <Form
                formik={formik}
                aria-label="Verify your email code"
                className="w-full gap-8"
            >
                {serverError ? (
                    <Alert
                        key={`${formik.submitCount}-${resend.resendCount}`}
                        tone="danger"
                    >
                        {serverError}
                    </Alert>
                ) : resend.notice ? (
                    <Alert key={resend.resendCount} tone="info">
                        {resend.notice}
                    </Alert>
                ) : null}
                <div ref={otpRef}>
                    <OtpField
                        label="OTP code"
                        required
                        field={formik.getFieldProps("code")}
                        meta={formik.getFieldMeta("code")}
                        helpers={formik.getFieldHelpers("code")}
                        onComplete={code => void handleComplete(code)}
                    />
                </div>
                <SubmitButton
                    formik={formik}
                    loading={isLoading}
                    size="lg"
                    className="h-12 w-full text-sm font-semibold"
                >
                    Verify email
                </SubmitButton>
            </Form>
            {resend.canResend && (
                <p className="text-muted-foreground flex flex-wrap items-center justify-center gap-1 text-sm">
                    <span>Didn&rsquo;t receive the email?</span>
                    {resend.secondsLeft > 0 ? (
                        <span className="text-foreground font-semibold tabular-nums">
                            Resend in {formatCountdown(resend.secondsLeft)}
                        </span>
                    ) : (
                        <Button
                            type="button"
                            variant="link"
                            className="font-semibold"
                            loading={resend.isResending}
                            onMouseDown={keepCodeFocus}
                            onClick={() => void resend.resend()}
                        >
                            Click to resend
                        </Button>
                    )}
                </p>
            )}
            <Button
                type="button"
                variant="link"
                className="text-muted-foreground hover:text-foreground font-semibold"
                onMouseDown={keepCodeFocus}
                onClick={() => onBack(null)}
            >
                <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
                Back to log in
            </Button>
        </div>
    );
}
