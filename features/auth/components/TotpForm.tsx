"use client";

import * as React from "react";
import { ArrowLeftIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { OtpField } from "@/components/form/otp-field";
import { SubmitButton } from "@/components/form/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useVerifyTotpController } from "@/features/auth/hooks/useVerifyTotpController";

type TotpFormProps = {
    email: string;
    /** The challenge id the login call returned. */
    challengeId: string;
    onUseDifferentAccount: () => void;
};

/** Step 2: the 6 digit code from the admin's authenticator app. */
export function TotpForm({
    email,
    challengeId,
    onUseDifferentAccount,
}: TotpFormProps) {
    const { formik, isLoading, serverError } = useVerifyTotpController({
        email,
        challengeId,
    });
    const otpRef = React.useRef<HTMLDivElement>(null);
    // The auto submit skips Form's own guard, so it keeps its own.
    const autoSubmitting = React.useRef(false);

    const { isSubmitting } = formik;

    // On arrival, and once each submit settles (an expired or wrong code
    // clears the slots), focus the first slot.
    React.useEffect(() => {
        if (isSubmitting) return;
        otpRef.current
            ?.querySelector<HTMLInputElement>('[data-slot="otp-slot"]')
            ?.focus();
    }, [serverError, isSubmitting]);

    const handleComplete = async (code: string) => {
        if (formik.isSubmitting || autoSubmitting.current) return;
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
        <div className="flex w-full flex-col items-center gap-6">
            <Form
                formik={formik}
                aria-label="Verify your authentication code"
                className="w-full"
            >
                {serverError && (
                    <Alert key={formik.submitCount} tone="danger">
                        {serverError}
                    </Alert>
                )}
                <div ref={otpRef}>
                    <OtpField
                        label="Authentication code"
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
                    className="mt-3 h-12 w-full text-base font-semibold"
                >
                    Verify and sign in
                </SubmitButton>
            </Form>
            <Button
                type="button"
                variant="link"
                className="text-muted-foreground hover:text-foreground font-semibold"
                onClick={onUseDifferentAccount}
            >
                <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
                Use a different account
            </Button>
        </div>
    );
}
