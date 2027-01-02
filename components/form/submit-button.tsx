"use client";

import type * as React from "react";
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
 * A mouse press would blur the field, whose error then pushes the button away
 * before the click lands. So the field keeps focus while the mouse is down, and
 * the button takes it on the click. That is still before the submit: a later
 * blur would validate again and wipe the errors the server sends.
 */
const keepFieldFocus = (event: React.MouseEvent) => event.preventDefault();

/** TypeScript's DOM types do not list `focusVisible` yet. */
const noFocusRing: FocusOptions & { focusVisible: boolean } = {
    focusVisible: false,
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
    onClick,
    children,
    ...props
}: SubmitButtonProps<Values>) {
    return (
        <Button
            type="submit"
            loading={loading || formik.isSubmitting}
            onMouseDown={keepFieldFocus}
            onClick={event => {
                // Enter in a field also clicks, with no detail. Focus stays there.
                if (event.detail > 0) event.currentTarget.focus(noFocusRing);
                onClick?.(event);
            }}
            {...props}
        >
            {children}
        </Button>
    );
}

export { SubmitButton };
export type { SubmitButtonProps };
