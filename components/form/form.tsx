"use client";

import * as React from "react";
import type { FormikProps } from "formik";

import { cn } from "@/lib/utils";

type FormProps<Values> = Omit<
    React.ComponentProps<"form">,
    "onSubmit" | "noValidate" | "onReset"
> & {
    formik: FormikProps<Values>;
};

function attentionMessage(count: number) {
    return count === 1
        ? "1 field needs attention"
        : `${count} fields need attention`;
}

const FOCUSABLE =
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), button:not([disabled]), select:not([disabled]), [tabindex="0"]';

/**
 * Focuses an invalid control. A group (radio group, radio cards) carries
 * aria-invalid but is not focusable itself, so focus its tab stop instead:
 * the checked option, or the first one.
 */
function focusControl(element: HTMLElement | null | undefined) {
    if (!element) return;
    if (element.matches(FOCUSABLE)) {
        element.focus();
        return;
    }
    element.querySelector<HTMLElement>(FOCUSABLE)?.focus();
}

/**
 * The <form> every kit form uses. It:
 * - renders `noValidate`, so Yup errors show instead of browser bubbles;
 * - ignores a second submit (Enter or click) while one is running;
 * - after a failed submit, or after server field errors land, moves focus to
 *   the first invalid control in page order and politely announces
 *   "N fields need attention". A role that cannot carry aria-invalid, such as
 *   a group around a file, marks itself with data-invalid="true" instead.
 */
function Form<Values>({
    formik,
    className,
    children,
    ...props
}: FormProps<Values>) {
    const formRef = React.useRef<HTMLFormElement>(null);
    const handledSubmit = React.useRef(0);
    const statusRef = React.useRef<HTMLDivElement>(null);

    const { submitCount, isSubmitting, isValidating, errors } = formik;
    const errorCount = Object.keys(errors).length;

    // Runs once per submit attempt, when it settles. Validation failures
    // settle with errors set; a 422 sets errors inside onSubmit, before
    // isSubmitting goes false, so both paths land here.
    React.useEffect(() => {
        if (submitCount === handledSubmit.current) return;
        if (isSubmitting || isValidating) return;
        handledSubmit.current = submitCount;
        if (errorCount === 0) return;

        focusControl(
            formRef.current?.querySelector<HTMLElement>(
                '[aria-invalid="true"], [data-invalid="true"]',
            ),
        );

        // The live region is a DOM side effect, so write it directly. Clear
        // first so the same message is announced again on a repeat.
        const status = statusRef.current;
        if (!status) return;
        status.textContent = "";
        const timer = window.setTimeout(() => {
            status.textContent = attentionMessage(errorCount);
        }, 100);
        return () => window.clearTimeout(timer);
    }, [submitCount, isSubmitting, isValidating, errorCount]);

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (formik.isSubmitting) return;
        formik.handleSubmit(event);
    };

    return (
        <form
            ref={formRef}
            noValidate
            onSubmit={handleSubmit}
            onReset={formik.handleReset}
            className={cn("flex flex-col gap-5", className)}
            {...props}
        >
            {children}
            <div
                ref={statusRef}
                role="status"
                aria-live="polite"
                className="sr-only"
            />
        </form>
    );
}

export { Form };
export type { FormProps };
