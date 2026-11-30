import * as React from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type BreadcrumbItem = { label: string; href?: string };

/**
 * Where this page sits. The last item is the current page
 * (aria-current="page", not a link).
 */
function Breadcrumb({
    items,
    className,
}: {
    items: readonly BreadcrumbItem[];
    className?: string;
}) {
    return (
        <nav aria-label="Breadcrumb" className={className}>
            <ol className="flex flex-wrap items-center gap-1 text-sm">
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;
                    return (
                        <li
                            key={`${item.label}-${index}`}
                            className="flex items-center gap-1"
                        >
                            {isLast || !item.href ? (
                                <span
                                    aria-current={isLast ? "page" : undefined}
                                    className={cn(
                                        "rounded-sm px-1.5 py-0.5 font-medium",
                                        isLast
                                            ? "bg-muted text-foreground"
                                            : "text-muted-foreground",
                                    )}
                                >
                                    {item.label}
                                </span>
                            ) : (
                                <Link
                                    href={item.href}
                                    className="text-muted-foreground hover:bg-muted hover:text-foreground focus-ring rounded-sm px-1.5 py-0.5 font-medium transition-colors"
                                >
                                    {item.label}
                                </Link>
                            )}
                            {!isLast && (
                                <ChevronRightIcon
                                    aria-hidden="true"
                                    className="text-muted-foreground size-4"
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

export { Breadcrumb };
