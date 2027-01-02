import * as React from "react";

import { SectionCard, type BreadcrumbItem } from "@/components/patterns/page";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { eventTitle } from "@/features/clinical/components/ClinicalBits";
import { BookOpenIcon } from "@/features/shell/icons";
import { FilePageIcon, FilmIcon } from "@/features/training/icons";
import { contentLabel } from "@/features/training/trainingLabels";
import type { Activity, MaterialType } from "@/features/training/types";
import { formatDate } from "@/lib/format";
import { newestFirst } from "@/lib/saving";
import { cn } from "@/lib/utils";

export const COURSES_PATH = "/training/courses";
export const MATRIX_PATH = "/training/matrix";
/** For a carer the API sends without a name. */
export const NAME_MISSING = "Name not recorded";

/** "Training & LMS > <section> > <page>", as on every training page. */
export function trainingBreadcrumb(
    section: "courses" | "matrix",
    page: string,
): BreadcrumbItem[] {
    return [
        { label: "Training & LMS", href: COURSES_PATH, icon: BookOpenIcon },
        section === "courses"
            ? { label: "LMS course", href: COURSES_PATH }
            : { label: "Training matrix", href: MATRIX_PATH },
        { label: page },
    ];
}

/** The Figma list headers: a 24px bold title, 16px text up to 683px wide. */
export const LIST_HEADER =
    "[&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:flex-nowrap [&>div]:items-center";
/** The Figma detail headers: a 28px bold title, 7px above its text. */
export const DETAIL_HEADER =
    "[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75";

/** A page header's supporting line at the Figma's 16px. */
export function HeaderText({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <span className={cn("block text-base leading-[normal]", className)}>
            {children}
        </span>
    );
}

/** A detail card with the Figma's 8px corners and bold title. */
export function DetailCard({
    className,
    ...props
}: React.ComponentProps<typeof SectionCard>) {
    return (
        <SectionCard
            className={cn(
                "rounded-md shadow-none [&_h2]:leading-[normal] [&_h2]:font-bold",
                className,
            )}
            {...props}
        />
    );
}

export type Detail = { label: string; value: React.ReactNode; wide?: boolean };

/** Label and value pairs at the Figma's 14px and 16px. */
export function Details({
    items,
    columns,
}: {
    items: readonly Detail[];
    columns: 2 | 3;
}) {
    return (
        <dl
            className={cn(
                "grid gap-x-6 gap-y-5",
                columns === 2 ? "sm:grid-cols-2" : "grid-cols-3",
            )}
        >
            {items.map(item => (
                <div
                    key={item.label}
                    className={cn(
                        "flex min-w-0 flex-col gap-1.5",
                        item.wide && "sm:col-span-full",
                    )}
                >
                    <dt className="text-muted-foreground text-sm leading-[normal]">
                        {item.label}
                    </dt>
                    <dd className="text-foreground text-base leading-[normal] font-medium wrap-break-word">
                        {item.value ?? "Not provided"}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** A badge without the border, as on the Figma cards and rows. */
export function PlainBadge({
    tone,
    children,
}: {
    tone: BadgeTone;
    children: string;
}) {
    return (
        <Badge tone={tone} className="h-5 border-transparent font-semibold">
            {children}
        </Badge>
    );
}

// The tag tokens name a category, never a status (docs/design.md).
const CONTENT_TONE: Record<string, string> = {
    VIDEO: "bg-tag-orange-tint text-tag-orange",
    TEXT: "bg-info-tint text-info",
};

const CHIP =
    "inline-flex h-5 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap";

/** Any kind the API sends, known here or not. */
export function ContentTypeChips({ types }: { types: readonly string[] }) {
    return (
        <span className="flex gap-1">
            {types.map(type => (
                <span
                    key={type}
                    className={cn(
                        CHIP,
                        CONTENT_TONE[type] ?? "bg-neutral-tint text-neutral",
                    )}
                >
                    {contentLabel(type)}
                </span>
            ))}
        </span>
    );
}

export function StaffTypeChips({
    labels,
    size = "sm",
}: {
    labels: readonly string[];
    size?: "sm" | "md";
}) {
    return (
        <span
            className={cn("flex flex-wrap", size === "md" ? "gap-3" : "gap-1")}
        >
            {labels.map(label => (
                <span
                    key={label}
                    className={cn(
                        CHIP,
                        "bg-neutral-tint text-neutral",
                        size === "md" && "h-6.5 px-3 text-sm",
                    )}
                >
                    {label}
                </span>
            ))}
        </span>
    );
}

/** The Figma "File type icon": a page with a film strip or a tag on it. */
export function MaterialIcon({ type }: { type: MaterialType }) {
    const video = type === "VIDEO";
    return (
        <span aria-hidden="true" className="relative block size-9 shrink-0">
            <FilePageIcon
                className={cn(
                    "text-neutral-border absolute inset-y-0 h-full w-4/5",
                    video ? "right-[10%]" : "right-[2.5%]",
                )}
            />
            {video ? (
                <FilmIcon className="text-tag-blue absolute top-[37.5%] left-[27.5%] size-[45%]" />
            ) : (
                <span className="text-primary-foreground bg-neutral absolute top-[45%] left-0 rounded-[2px] px-0.75 py-0.5 text-[10px] leading-3 font-bold">
                    TXT
                </span>
            )}
        </span>
    );
}

/** An audit card's entries, newest first: what happened, who did it, and when. */
export function AuditTrail({ history }: { history: readonly Activity[] }) {
    if (history.length === 0)
        return (
            <p className="text-muted-foreground text-sm">
                Nothing recorded yet.
            </p>
        );
    return (
        <ol className="flex flex-col gap-5">
            {newestFirst(history).map(({ id, event, note, actorName, at }) => (
                <li key={id} className="flex flex-col gap-1 leading-[normal]">
                    <span className="text-foreground text-base leading-[normal] font-medium wrap-break-word">
                        {eventTitle(event)}
                    </span>
                    {note && (
                        <span className="text-foreground text-sm leading-[normal] wrap-break-word whitespace-pre-line">
                            {note}
                        </span>
                    )}
                    {actorName && (
                        <span className="text-foreground text-sm leading-[normal]">
                            {`By ${actorName}`}
                        </span>
                    )}
                    <span className="text-muted-foreground text-sm leading-[normal]">
                        {formatDate(at)}
                    </span>
                </li>
            ))}
        </ol>
    );
}

/*
 * The Figma form boxes: 48px high, 6px corners, 4px under the label. Same
 * overrides as the tenant form (spec 0029).
 */
const FIELD = "gap-1 [&>label]:leading-4.5";
export const INPUT_CLASS = `${FIELD} **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3`;
export const GROUP_CLASS = `${FIELD} **:data-[slot=input-group]:h-12 **:data-[slot=input-group]:rounded-sm **:data-[slot=input-group]:px-3`;
export const SELECT_CLASS = `${FIELD} **:data-[slot=select-trigger]:h-12 **:data-[slot=select-trigger]:rounded-sm **:data-[slot=select-trigger]:px-3 [&_button_svg]:size-5`;
export const TEXTAREA_CLASS = `${FIELD} **:data-[slot=textarea]:rounded-sm **:data-[slot=textarea]:px-3`;
/** Checkbox cards as the Figma draws them: the label first, an 18px box last. */
export const CARDS_CLASS = `${FIELD} [&_[role=group]>label]:flex-row-reverse [&_[role=group]>label]:items-center [&_[role=group]>label]:p-3.75 [&_[role=group]>label_span]:leading-4.5 [&_[role=checkbox]]:mt-0 [&_[role=checkbox]]:size-4.5`;
