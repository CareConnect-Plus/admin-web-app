import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { QueryErrorState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";

import { cn } from "@/lib/utils";

/** Kit fields at the Figma's size: an 18px label, then a 48px box. */
export const FIELD =
    "min-w-0 gap-1 [&>label]:leading-4.5 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3 [&>[data-slot=input]]:h-12 **:data-[slot=input-group]:h-12 **:data-[slot=input-group]:rounded-sm **:data-[slot=input-group]:px-3 [&_[data-slot=input-group]_input]:px-0";

/**
 * One part of the profile: its title and text on the left, its card on the
 * right. The card drops below once it has less than 560px, as in Figma.
 */
export function ProfileSection({
    titleId,
    title,
    description,
    className,
    children,
}: {
    titleId: string;
    title: string;
    description: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "flex flex-wrap items-start gap-x-8 gap-y-4",
                className,
            )}
        >
            <div className="flex max-w-70 min-w-50 flex-1 flex-col leading-[normal]">
                <h2
                    id={titleId}
                    className="text-foreground text-base leading-[normal] font-semibold"
                >
                    {title}
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal] break-words">
                    {description}
                </p>
            </div>
            <div className="border-border bg-card max-w-180 min-w-[min(100%,35rem)] flex-1 overflow-clip rounded-xl border">
                {children}
            </div>
        </section>
    );
}

/**
 * A card's data, or its loading and error states. Data already on screen stays
 * when a later refetch fails.
 */
export function CardData<Data>({
    query,
    label,
    children,
}: {
    query: UseQueryResult<Data>;
    /** What is loading, such as "your logins". */
    label: string;
    children: (data: Data) => ReactNode;
}) {
    if (query.data !== undefined) return children(query.data);
    if (query.isError)
        return (
            <QueryErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
                title={`We could not load ${label}`}
            />
        );
    return (
        <div aria-busy="true" className="flex flex-col gap-2 p-6">
            <span className="sr-only" role="status">{`Loading ${label}`}</span>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-3/4" />
        </div>
    );
}

/** The Cancel and Save Changes row under a card's fields. */
export function CardFooter({ children }: { children: ReactNode }) {
    return (
        <div className="border-border flex flex-wrap justify-end gap-4 border-t px-6 py-4">
            {children}
        </div>
    );
}

export const CANCEL_BUTTON = "h-12 w-28 px-4 font-semibold";
export const SAVE_BUTTON = "h-12 min-w-31 px-3.5 font-semibold";
