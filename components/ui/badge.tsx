import * as React from "react";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

/*
 * Tone meanings never change between screens (docs/design.md):
 * success = active, approved, paid, healthy · warning = pending, expiring,
 * at risk · danger = rejected, failed, locked, suspended, Red Zone ·
 * info = in review, scheduled, in progress · neutral = inactive, draft,
 * default, archived. When a status fits two, the more severe tone wins.
 */
const badgeVariants = cva(
    "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
    {
        variants: {
            tone: {
                success: "border-success-border bg-success-tint text-success",
                warning: "border-warning-border bg-warning-tint text-warning",
                danger: "border-danger-border bg-danger-tint text-danger",
                info: "border-info-border bg-info-tint text-info",
                neutral: "border-neutral-border bg-neutral-tint text-neutral",
            },
            size: {
                sm: "h-5.5 px-2 text-xs",
                md: "h-6.5 px-2.5 text-xs",
            },
        },
        defaultVariants: { tone: "neutral", size: "sm" },
    },
);

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

type BadgeProps = Omit<React.ComponentProps<"span">, "children"> & {
    tone: BadgeTone;
    /** The status in words. Always present, so colour is never the only signal. */
    children: string;
    /** A small decorative dot before the label. */
    dot?: boolean;
    /** sm is 22px, md is 26px. */
    size?: "sm" | "md";
};

function Badge({
    tone,
    children,
    dot = false,
    size = "sm",
    className,
    ...props
}: BadgeProps) {
    return (
        <span
            data-slot="badge"
            data-tone={tone}
            className={cn(badgeVariants({ tone, size }), className)}
            {...props}
        >
            {dot && (
                <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-current"
                />
            )}
            {children}
        </span>
    );
}

export { Badge, badgeVariants };
