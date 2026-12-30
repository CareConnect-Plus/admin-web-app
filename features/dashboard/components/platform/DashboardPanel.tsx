import * as React from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The card and heading spacing every Super Admin dashboard panel shares. The
 * padding is 23px because the Figma's 24px includes the 1px border.
 */
export function DashboardPanel({
    title,
    description,
    action,
    children,
    className,
}: {
    /** An h2, and the region's name. */
    title: string;
    description?: string;
    /** At the right of the heading: a "View all" link or a badge. */
    action?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "border-border bg-card flex flex-col gap-5 rounded-xl border p-5.75 shadow-xs",
                className,
            )}
        >
            <div
                className={cn(
                    "flex justify-between gap-4",
                    description ? "items-start" : "items-center",
                )}
            >
                <div className="flex min-w-0 flex-col gap-2">
                    <h2
                        id={titleId}
                        className="text-foreground text-lg leading-5.75 font-semibold"
                    >
                        {title}
                    </h2>
                    {description && (
                        <p className="text-muted-foreground text-sm leading-[normal]">
                            {description}
                        </p>
                    )}
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}

/** "View all", which names its section for screen readers. */
export function ViewAllLink({ href, of }: { href: string; of: string }) {
    return (
        <Link
            href={href}
            className={cn(
                buttonVariants({ variant: "link" }),
                "leading-[normal] font-semibold",
            )}
        >
            View all
            <span className="sr-only"> {of}</span>
        </Link>
    );
}
