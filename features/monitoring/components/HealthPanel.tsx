import * as React from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * The card every Platform Health panel shares: a small title, a large figure
 * with its status, and a line of context. The padding is 19px because the
 * Figma's 20px includes the 1px border.
 */
export function HealthPanel({
    title,
    figure,
    status,
    description,
    children,
    className,
}: {
    /** An h2, and the region's name. */
    title: string;
    figure: React.ReactNode;
    status?: { tone: BadgeTone; label: string };
    description: string;
    children: React.ReactNode;
    className?: string;
}) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "border-border bg-card flex min-w-0 flex-col gap-5 rounded-xl border p-4.75 shadow-xs",
                className,
            )}
        >
            <div className="text-muted-foreground flex flex-col gap-2 text-sm leading-[normal]">
                <h2 id={titleId} className="font-semibold">
                    {title}
                </h2>
                <div className="flex flex-col">
                    <div className="flex flex-wrap items-center gap-x-4">
                        <p className="text-foreground text-[1.75rem] leading-[normal] font-bold">
                            {figure}
                        </p>
                        {status && (
                            <Badge
                                tone={status.tone}
                                dot
                                className="font-semibold"
                            >
                                {status.label}
                            </Badge>
                        )}
                    </div>
                    <p>{description}</p>
                </div>
            </div>
            {children}
        </section>
    );
}
