import * as React from "react";

import { cn } from "@/lib/utils";

type SectionCardProps = {
    /** An h2. */
    title: string;
    description?: React.ReactNode;
    actions?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
};

/** A titled white card that groups one part of a detail or settings page. */
function SectionCard({
    title,
    description,
    actions,
    children,
    className,
}: SectionCardProps) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                "border-border bg-card flex flex-col gap-5 rounded-xl border p-6 shadow-sm",
                className,
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2
                        id={titleId}
                        className="text-foreground text-lg font-semibold"
                    >
                        {title}
                    </h2>
                    {description && (
                        <p className="text-muted-foreground text-sm">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex shrink-0 items-center gap-3">
                        {actions}
                    </div>
                )}
            </div>
            {children}
        </section>
    );
}

export { SectionCard };
export type { SectionCardProps };
