"use client";

import * as React from "react";
import Link from "next/link";
import { HeartPulseIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import type { BadgeTone } from "@/components/ui/badge";
import type { ClinicalPerson } from "@/features/clinical/stubs/people";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/** "Clinical Management > <section> > <page>", as on every clinical detail. */
export function clinicalBreadcrumb(
    section: { label: string; href: string },
    page: string,
): BreadcrumbItem[] {
    return [
        {
            label: "Clinical Management",
            href: "/clinical",
            icon: HeartPulseIcon,
        },
        section,
        { label: page },
    ];
}

/** A pause before a stubbed write lands, so loading states show. */
export const wait = (ms: number) =>
    new Promise(resolve => setTimeout(resolve, ms));

export const nowIso = () => new Date().toISOString();

/**
 * For buttons the Figma draws but no frame designs yet (Threshold settings,
 * Open patient record). STUB: each becomes a link once its page exists.
 */
export function comingSoon(what: string) {
    notify.info("Coming soon", `${what} will be available in a later release.`);
}

const TONE_TEXT: Record<BadgeTone, string> = {
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
    info: "text-info",
    neutral: "text-foreground",
};

/** A coloured value, such as "Verified" or "Withdrawn". Words carry the meaning. */
export function ToneText({
    tone,
    children,
}: {
    tone: BadgeTone;
    children: React.ReactNode;
}) {
    return <span className={TONE_TEXT[tone]}>{children}</span>;
}

/** Recorded text, such as a review note, in a soft grey box. */
export function NoteBlock({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "bg-muted text-foreground min-h-20 rounded-lg px-3.5 py-3 text-base text-pretty whitespace-pre-line",
                className,
            )}
        >
            {children}
        </div>
    );
}

/** A small label above its content, for blocks a `DetailGrid` cannot hold. */
export function LabelledBlock({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-2">
            <span className="text-muted-foreground text-sm">{label}</span>
            {children}
        </div>
    );
}

/** A small avatar beside "Sarah Eze · Carer". */
export function PersonInline({
    person,
    withRole = true,
}: {
    person: ClinicalPerson;
    withRole?: boolean;
}) {
    return (
        <span className="flex items-center gap-2">
            <Avatar
                name={person.name}
                src={person.avatarUrl}
                size="xs"
                decorative
            />
            <span>
                {withRole ? `${person.name} · ${person.role}` : person.name}
            </span>
        </span>
    );
}

/** The white card a list card grid links from (Incident logs, Clinical review). */
export function RecordCard({
    href,
    label,
    children,
}: {
    href: string;
    /** The link's accessible name, such as "Patient fall, INC-00128". */
    label: string;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={href}
            aria-label={label}
            className="border-border bg-card hover:border-input-hover focus-ring flex w-full flex-col gap-4 rounded-xl border p-4 transition-colors"
        >
            {children}
        </Link>
    );
}

/** A label at the left and its value at the right, inside a record card. */
export function CardRow({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <span className="flex items-center justify-between gap-4 text-sm">
            <span className="text-subtle-foreground">{label}</span>
            <span className="text-foreground min-w-0 truncate font-medium">
                {children}
            </span>
        </span>
    );
}

/** A timeline entry list: bold title, then "time · who". */
export function EventList({
    items,
}: {
    items: readonly { title: string; detail: string }[];
}) {
    return (
        <ol className="flex flex-col gap-5">
            {items.map((item, index) => (
                <li
                    key={`${item.title}-${index}`}
                    className="flex flex-col gap-1"
                >
                    <span className="text-foreground text-sm font-semibold">
                        {item.title}
                    </span>
                    <span className="text-muted-foreground text-sm">
                        {item.detail}
                    </span>
                </li>
            ))}
        </ol>
    );
}

export const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
