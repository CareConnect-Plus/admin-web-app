"use client";

import type { FormikProps } from "formik";

import { Button, type ButtonProps } from "@/components/ui/button";

type SubmitButtonProps<Values> = Omit<
    ButtonProps,
    "type" | "loading" | "size"
> & {
    formik: FormikProps<Values>;
    /** The controller's `isLoading` (the mutation is running). */
    loading?: boolean;
    size?: "sm" | "md" | "lg";
};

/**
 * Never greyed out for invalid values: autofill and screen reader users can
 * always press it and hear what is wrong. It only locks while the submit is
 * running, and then shows the spinner (clicks and Enter are ignored, focus
 * stays on it).
 *
 * For an edit form with no changes, pass `ariaDisabled` and wrap it in
 * `DisabledReason reason="No changes yet"`.
 */
function SubmitButton<Values>({
    formik,
    loading = false,
    children,
    ...props
}: SubmitButtonProps<Values>) {
    return (
        <Button
            type="submit"
            loading={loading || formik.isSubmitting}
            {...props}
        >
            {children}
        </Button>
    );
}

export { SubmitButton };
export type { SubmitButtonProps };
