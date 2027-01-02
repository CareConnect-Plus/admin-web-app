"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightIcon, HeartPulseIcon } from "lucide-react";

import { SectionCard, type BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { newestFirst } from "@/features/clinical/lib/saving";
import type { Activity } from "@/features/clinical/types";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import { styleOf } from "@/features/patients/patientLabels";
import { useCan } from "@/features/permissions/hooks/useCan";
import { formatDateTime, humanizeEnum } from "@/lib/format";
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
 * For buttons the Figma draws but no frame designs yet, such as those in
 * Messages. STUB: each becomes a link once its page exists.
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

/** A small avatar beside a name. The API sends no picture or role. */
export function PersonInline({ name }: { name: string }) {
    return (
        <span className="flex items-center gap-2">
            <Avatar name={name} src={null} size="xs" decorative />
            <span className="min-w-0 truncate">{name}</span>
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

/** What a value reads as when the API leaves it empty. */
export const NOT_RECORDED = "Not recorded";

/** "30 Nov 2026, 14:05", or "Not recorded". */
export const when = (at: string | null) =>
    at ? formatDateTime(at) : NOT_RECORDED;

type PatientNames = { patientName: string | null; patientCode: string | null };

/** The patient's name, else their code. */
export const patientTitle = ({ patientName, patientCode }: PatientNames) =>
    patientName || patientCode || NOT_RECORDED;

/** "Amina Okafor · PC-000128", as on every clinical detail. */
export const patientLabel = ({ patientName, patientCode }: PatientNames) =>
    [patientName, patientCode].filter(Boolean).join(" · ") || NOT_RECORDED;

/** A wire value's badge style. Empty reads "Not recorded", new words as sent. */
export const clinicalStyle = <Key extends string>(
    styles: Record<Key, StatusStyle>,
    value: string | null,
): StatusStyle =>
    value ? styleOf(styles, value) : { label: NOT_RECORDED, tone: "neutral" };

/** A status badge that also reads well for a value this app does not know. */
export function StateBadge<Key extends string>({
    styles,
    value,
    suffix = "",
}: {
    styles: Record<Key, StatusStyle>;
    value: string | null;
    /** Words after the label, such as "severity". */
    suffix?: string;
}) {
    const { label, tone } = clinicalStyle(styles, value);
    return (
        <Badge tone={tone} dot={!suffix} className="shrink-0">
            {value && suffix ? `${label} ${suffix}` : label}
        </Badge>
    );
}

/** An event the API names in capitals gets readable words. */
const eventTitle = (event: string) =>
    /^[A-Z0-9_ ]+$/.test(event) ? humanizeEnum(event) : event;

/** A record's history, newest first: what happened, who and when, the note. */
export function HistoryCard({
    title = "Audit history",
    history,
}: {
    title?: string;
    history: readonly Activity[];
}) {
    return (
        <SectionCard title={title}>
            {history.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    Nothing recorded yet.
                </p>
            ) : (
                <ol className="flex flex-col gap-5">
                    {newestFirst(history).map(
                        ({ id, event, note, actorName, at }) => (
                            <li key={id} className="flex flex-col gap-1">
                                <span className="text-foreground text-sm font-semibold wrap-break-word">
                                    {eventTitle(event)}
                                </span>
                                <span className="text-muted-foreground text-sm">
                                    {`${actorName || "System"} · ${when(at)}`}
                                </span>
                                {note && (
                                    <span className="text-foreground text-sm wrap-break-word whitespace-pre-line">
                                        {note}
                                    </span>
                                )}
                            </li>
                        ),
                    )}
                </ol>
            )}
        </SectionCard>
    );
}

/** A link inside a detail card, such as the visit an incident came from. */
export function TextLink({
    href,
    children,
}: {
    href: string;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={href}
            className={buttonVariants({
                variant: "link",
                className: "h-auto p-0",
            })}
        >
            {children}
        </Link>
    );
}

/**
 * The header button to the patient's own page. Hidden from an admin who may
 * not read People & Care, and when the record has no patient id.
 */
export function PatientLink({
    patientId,
    tab,
    children,
}: {
    patientId: string | null;
    /** Opens the patient's page on this tab. */
    tab?: string;
    children: React.ReactNode;
}) {
    const allowed = useCan("PATIENT_CARE.read");
    if (!allowed || !patientId) return null;
    const query = tab ? `?tab=${tab}` : "";
    return (
        <Link
            href={`/patients/${encodeURIComponent(patientId)}${query}`}
            className={buttonVariants({ size: "lg" })}
        >
            {children}
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Link>
    );
}

export const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
