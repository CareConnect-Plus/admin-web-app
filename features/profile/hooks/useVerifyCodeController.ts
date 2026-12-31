"use client";

import * as React from "react";
import { useFormik } from "formik";

import { sendCodeStub, verifyCodeStub } from "@/features/profile/stubs/profile";
import { notify } from "@/lib/notify";

export const CODE_LENGTH = 6;
export const WRONG_CODE_MESSAGE =
    "That code is not correct. Check it and try again";
const RESEND_SECONDS = 60; // ASSUMED: as on sign in.

/** The emailed code (spec 0033 AC-5, AC-6). `onVerified` runs once it is right. */
export function useVerifyCodeController(onVerified: () => void) {
    const [availableAt, setAvailableAt] = React.useState(
        () => Date.now() + RESEND_SECONDS * 1000,
    );
    const [now, setNow] = React.useState(() => Date.now());
    const [isResending, setIsResending] = React.useState(false);
    const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));

    // Counts from a deadline, so a throttled background tab stays right.
    React.useEffect(() => {
        const timer = window.setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= availableAt) window.clearInterval(timer);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [availableAt]);

    const formik = useFormik({
        initialValues: { code: "" },
        // The only error is a refused code; typing again clears it.
        validateOnBlur: false,
        onSubmit: async ({ code }, helpers) => {
            if (code.length < CODE_LENGTH || isResending) return;
            try {
                await verifyCodeStub(code); // STUB: becomes the verify mutation.
            } catch {
                await helpers.setFieldValue("code", "", false);
                helpers.setFieldError("code", WRONG_CODE_MESSAGE);
                return;
            }
            onVerified();
        },
    });

    const resend = async () => {
        if (isResending || formik.isSubmitting) return;
        setIsResending(true);
        await sendCodeStub(); // STUB: becomes the resend mutation.
        formik.resetForm();
        const sentAt = Date.now();
        setNow(sentAt);
        setAvailableAt(sentAt + RESEND_SECONDS * 1000);
        setIsResending(false);
        notify.success("We sent you a new code");
    };

    return {
        formik,
        isLoading: formik.isSubmitting,
        secondsLeft,
        isResending,
        resend,
    };
}
