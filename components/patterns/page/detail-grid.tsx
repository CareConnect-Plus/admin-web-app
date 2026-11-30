import * as React from "react";

import { cn } from "@/lib/utils";

export type DetailItem = { label: string; value?: React.ReactNode };

type DetailGridProps = {
    items: readonly DetailItem[];
    /** Default 3. */
    columns?: 1 | 2 | 3;
    className?: string;
};

const columnClasses = {
    1: "grid-cols-1",
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
} as const;

function isEmpty(value: React.ReactNode) {
    return (
        value === undefined ||
        value === null ||
        value === false ||
        (typeof value === "string" && value.trim() === "")
    );
}

/**
 * Label and value pairs, as on Session Details. An empty value shows
 * "Not provided" in muted text, never a blank.
 */
function DetailGrid({ items, columns = 3, className }: DetailGridProps) {
    return (
        <dl
            data-slot="detail-grid"
            className={cn(
                "grid gap-x-8 gap-y-4",
                columnClasses[columns],
                className,
            )}
        >
            {items.map(item => (
                <div key={item.label} className="flex min-w-0 flex-col gap-1">
                    <dt className="text-muted-foreground text-xs font-medium">
                        {item.label}
                    </dt>
                    <dd
                        className={cn(
                            "text-sm break-words",
                            isEmpty(item.value)
                                ? "text-muted-foreground"
                                : "text-foreground font-medium",
                        )}
                    >
                        {isEmpty(item.value) ? "Not provided" : item.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export { DetailGrid };
export type { DetailGridProps };
