import * as React from "react";
import Link from "next/link";
import type { FormikProps } from "formik";
import { PlusIcon, TrashIcon } from "lucide-react";

import { SubmitButton } from "@/components/form/submit-button";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import { RoundButton } from "@/features/patients/components/PatientBits";
import type { Person } from "@/features/patients/types";
import { cn } from "@/lib/utils";

/** The Figma form card: a semibold title over fields 24px apart. */
export function FormCard({
    title,
    className,
    children,
}: {
    title: string;
    /** For the fields, such as a smaller gap between them. */
    className?: string;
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
            <div className={cn("flex flex-col gap-6", className)}>
                {children}
            </div>
        </section>
    );
}

/** One added item: its name, a line about it, then edit and remove. */
export function EntryRow({
    name,
    detail,
    onEdit,
    onRemove,
}: {
    name: string;
    detail: string;
    onEdit: () => void;
    onRemove: () => void;
}) {
    return (
        <li className="bg-muted flex items-center justify-between gap-3 rounded-sm px-3 py-2">
            <span className="flex min-w-0 flex-col gap-1 leading-[normal] wrap-break-word">
                <span className="text-foreground text-sm leading-[normal] font-medium">
                    {name}
                </span>
                <span className="text-muted-foreground text-xs leading-[normal]">
                    {detail}
                </span>
            </span>
            <span className="flex shrink-0 gap-2">
                <RoundButton small label={`Edit ${name}`} onClick={onEdit}>
                    <EditIcon className="size-3.5" />
                </RoundButton>
                <RoundButton
                    small
                    danger
                    label={`Remove ${name}`}
                    onClick={onRemove}
                >
                    <TrashIcon aria-hidden="true" className="size-3.5" />
                </RoundButton>
            </span>
        </li>
    );
}

/** The small text button under a list of entries, at its right edge. */
export function AddMoreButton({
    onClick,
    children,
}: {
    onClick: () => void;
    children: string;
}) {
    return (
        <Button
            variant="link"
            className="text-foreground w-fit gap-2 self-end text-xs font-semibold"
            onClick={onClick}
        >
            <PlusIcon aria-hidden="true" className="size-5" />
            {children}
        </Button>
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
