"use client";

import * as React from "react";
import Image from "next/image";
import { UsersRoundIcon, type LucideIcon } from "lucide-react";

import type { BreadcrumbItem } from "@/components/patterns/page";
import { cn } from "@/lib/utils";
import { formatDate, formatTime } from "@/lib/format";
import { findBand } from "@/features/staff/stubs/catalog";
import type { AuditEntry } from "@/features/staff/stubs/staff";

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

/*
 * Band chip colours from the tone tints (spec 0012): the Figma blue has no
 * token and fails AA on its tint, so the four bands map to four tones.
 */
const BAND_TONE: Record<string, string> = {
    "band-a": "bg-success-tint text-success",
    "band-b": "bg-warning-tint text-warning",
    "band-c": "bg-neutral-tint text-neutral",
    "band-d": "bg-info-tint text-info",
};

/** "Band C" in a small square chip, as on the staff type cards. */
export function BandChip({ bandId }: { bandId: string }) {
    const band = findBand(bandId);
    if (!band) return null;
    return (
        <span
            className={cn(
                "inline-flex h-6 w-fit items-center rounded-sm px-2.5 text-sm font-semibold whitespace-nowrap",
                BAND_TONE[bandId] ?? BAND_TONE["band-c"],
            )}
        >
            {band.name}
        </span>
    );
}

/** "7 Dec 2024 · 11:20". */
export const formatWhen = (iso: string) =>
    `${formatDate(iso)} · ${formatTime(iso)}`;

/** An audit card body: bold title, "detail · when", then who. */
export function AuditEntries({ items }: { items: readonly AuditEntry[] }) {
    return (
        <ol className="flex flex-col gap-5">
            {items.map(item => (
                <li
                    key={`${item.title}-${item.at}`}
                    className="flex flex-col gap-1"
                >
                    <span className="text-foreground text-base font-semibold">
                        {item.title}
                    </span>
                    <span className="text-foreground text-sm">
                        {item.detail
                            ? `${item.detail} · ${formatWhen(item.at)}`
                            : formatWhen(item.at)}
                    </span>
                    <span className="text-muted-foreground text-sm">
                        {item.by}
                    </span>
                </li>
            ))}
        </ol>
    );
}

/** The Figma "File type icon": a page outline with a teal PDF tag. */
export function PdfIcon() {
    return (
        <span aria-hidden="true" className="relative block size-9 shrink-0">
            <Image
                src="/icons/file-page.svg"
                alt=""
                width={29}
                height={36}
                className="absolute inset-y-0 right-[2.5%] h-9 w-[28.8px]"
                unoptimized
            />
            <span className="bg-info text-primary-foreground absolute top-[45.56%] left-[6.94%] rounded-[2px] px-[3px] py-0.5 text-[8px] leading-none font-extrabold">
                PDF
            </span>
        </span>
    );
}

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
