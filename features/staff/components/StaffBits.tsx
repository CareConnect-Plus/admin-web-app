"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { UsersRoundIcon, type LucideIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import { AccessDeniedState, Loaded } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** "Staff Management > <section> > <page>", as on every staff detail. */
export function staffBreadcrumb(
    section: { label: string; href: string },
    page: string,
): BreadcrumbItem[] {
    return [
        { label: "Staff Management", href: "/staff", icon: UsersRoundIcon },
        section,
        { label: page },
    ];
}

/** A pay band's name in a small square chip, as on the staff type cards. */
export function BandChip({ name }: { name: string }) {
    return (
        <span className="bg-neutral-tint text-neutral inline-flex min-h-6 w-fit items-center rounded-sm px-2.5 text-sm font-semibold">
            {name}
        </span>
    );
}

/**
 * One part of a profile, such as the wallet, or its loading and failed states.
 * A failed refresh keeps what is shown; losing access removes it at once.
 */
export function StaffPart<Data>({
    query,
    label,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What is loading, such as "the competencies". */
    label: string;
    children: (data: Data) => React.ReactNode;
}) {
    if (isAccessDenied(query.error))
        return (
            <div className="border-border bg-card rounded-xl border">
                <AccessDeniedState />
            </div>
        );
    return (
        <div className="flex flex-col gap-6">
            <RefreshNotice queries={[query]} />
            <Loaded query={query} label={label}>
                {children}
            </Loaded>
        </div>
    );
}

/** A problem with a form that no single field owns. */
export function FormAlert({ children }: { children: React.ReactNode }) {
    return children ? <Alert tone="danger">{children}</Alert> : null;
}

/** "Not recorded" for a date the API left empty. */
export const dayOr = (value: string | null | undefined, none = NOT_RECORDED) =>
    value ? formatDate(value) : none;

/** A detail card's "nothing selected yet" state: icon, title, one line. */
export function SelectPrompt({
    icon: Icon,
    title,
    text,
}: {
    icon: LucideIcon;
    title: string;
    text: string;
}) {
    return (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 py-10 text-center">
            <span className="bg-muted text-foreground flex size-15 items-center justify-center rounded-full">
                <Icon aria-hidden="true" className="size-6" />
            </span>
            <p className="text-foreground text-base font-semibold">{title}</p>
            <p className="text-muted-foreground max-w-80 text-sm text-pretty">
                {text}
            </p>
        </div>
    );
}

/** A selectable row card (competencies, certificates). Muted when selected. */
export function SelectableCard({
    selected,
    onSelect,
    children,
}: {
    selected: boolean;
    onSelect: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
            className={cn(
                "border-border focus-ring hover:border-input-hover flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors",
                selected ? "bg-muted" : "bg-card",
            )}
        >
            {children}
        </button>
    );
}
