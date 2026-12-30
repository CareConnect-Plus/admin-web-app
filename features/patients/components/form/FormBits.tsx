import * as React from "react";
import Link from "next/link";
import type { FormikProps } from "formik";

import { SubmitButton } from "@/components/form/submit-button";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import type { Person } from "@/features/patients/types";
import { cn } from "@/lib/utils";

/** The Figma form card: a semibold title over fields 24px apart. */
export function FormCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-md border p-5"
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-semibold"
            >
                {title}
            </h2>
            <div className="flex flex-col gap-6">{children}</div>
        </section>
    );
}

/** People as select options, each with a 24px photo. */
export const personOptions = (people: readonly Person[]) =>
    people.map(person => ({
        value: person.name,
        label: person.name,
        icon: (
            <Avatar
                name={person.name}
                src={person.avatarUrl}
                size="xs"
                decorative
            />
        ),
    }));

/** A person's name is 16px beside the photo, 8px apart. */
export const PERSON_SELECT =
    "[&_[data-slot=select-value]:not([data-placeholder])]:text-base [&_[data-slot=select-value]_span]:gap-2";

/** The 48px Cancel and save buttons under a form page. */
export function FormFooter<Values>({
    formik,
    cancelHref,
    cancelClassName,
    submitLabel,
    blocked,
}: {
    formik: FormikProps<Values>;
    cancelHref: string;
    cancelClassName?: string;
    submitLabel: string;
    /** Why the form cannot be saved yet, or null. */
    blocked: string | null;
}) {
    const submit = (
        <SubmitButton formik={formik} className="h-12 px-4 font-semibold">
            {submitLabel}
        </SubmitButton>
    );
    return (
        <div className="flex flex-wrap justify-end gap-4">
            <Link
                href={cancelHref}
                className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "h-12 min-w-20 px-4 font-semibold",
                    cancelClassName,
                )}
            >
                Cancel
            </Link>
            {blocked ? (
                <DisabledReason reason={blocked}>{submit}</DisabledReason>
            ) : (
                submit
            )}
        </div>
    );
}
