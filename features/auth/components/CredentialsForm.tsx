"use client";

import * as React from "react";

import { CheckboxField } from "@/components/form/checkbox-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { Alert } from "@/components/ui/alert";
import { useSignInController } from "@/features/auth/hooks/useSignInController";
import type { Challenge } from "@/features/auth/types";
import type { Portal } from "@/lib/api/types";

type CredentialsFormProps = {
    portal: Portal;
    /** Set when the admin comes back from the code step. */
    initialEmail?: string;
    initialRememberDevice?: boolean;
    /** The alert to show on arrival when the code step ended. */
    initialError?: string | null;
    /** Called with the email, the remember choice and the challenge. */
    onChallenge: (
        email: string,
        rememberDevice: boolean,
        challenge: Challenge,
    ) => void;
};

/** Step 1: email, password and "Remember for 30 days" (Figma `4052:16994`). */
export function CredentialsForm({
    portal,
    initialEmail = "",
    initialRememberDevice = false,
    initialError = null,
    onChallenge,
}: CredentialsFormProps) {
    const { formik, isLoading, serverError } = useSignInController({
        portal,
        initialEmail,
        initialRememberDevice,
        initialError,
        onChallenge,
    });
    const passwordRef = React.useRef<HTMLDivElement>(null);
    const wasSubmitting = React.useRef(false);

    const { isSubmitting } = formik;
    const password = formik.values.password;
    const hasFieldErrors = Object.keys(formik.errors).length > 0;

    const focusPassword = () =>
        passwordRef.current?.querySelector("input")?.focus();

    // Coming back from the code step: the email is kept, so start in Password.
    React.useEffect(() => {
        if (initialEmail) focusPassword();
        // Only on mount; a later prop change is not a new arrival.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // After a rejected password the controller clears it; put the admin back
    // in the Password field. A locked account keeps the values and focus.
    // A submit that failed validation is left to Form, which focuses the
    // first invalid field.
    React.useEffect(() => {
        if (isSubmitting) {
            wasSubmitting.current = true;
            return;
        }
        if (!wasSubmitting.current) return;
        wasSubmitting.current = false;
        if (serverError && password === "" && !hasFieldErrors) {
            focusPassword();
        }
    }, [isSubmitting, serverError, password, hasFieldErrors]);

    return (
        <Form formik={formik} aria-label="Sign in" className="w-full">
            {serverError && (
                <Alert key={formik.submitCount} tone="danger">
                    {serverError}
                </Alert>
            )}
            <TextField
                label="Email address"
                type="email"
                autoComplete="username"
                placeholder="Enter your email"
                required
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <div ref={passwordRef}>
                <TextField
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    field={formik.getFieldProps("password")}
                    meta={formik.getFieldMeta("password")}
                />
            </div>
            <CheckboxField
                label="Remember for 30 days"
                field={formik.getFieldProps({
                    name: "rememberDevice",
                    type: "checkbox",
                })}
                meta={formik.getFieldMeta("rememberDevice")}
            />
            <SubmitButton
                formik={formik}
                loading={isLoading}
                size="lg"
                className="mt-1 h-12 w-full text-base font-semibold"
            >
                Sign in
            </SubmitButton>
        </Form>
    );
}
