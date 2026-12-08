"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PaginationProps = {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    /** Names the navigation, such as "Sessions pages". */
    label?: string;
    /** Keep the row on one page or none, both ends blocked ("Page 1 of 1"). */
    alwaysShow?: boolean;
    className?: string;
};

/**
 * Previous and Next plus "Page X of Y", as in the Figma. Hidden when there is
 * one page or none, unless `alwaysShow` is set. The ends use `ariaDisabled`,
 * so focus stays on the button that was just pressed even when it becomes
 * disabled.
 */
function Pagination({
    page,
    totalPages: pages,
    onPageChange,
    label = "Pagination",
    alwaysShow = false,
    className,
}: PaginationProps) {
    if (pages <= 1 && !alwaysShow) return null;
    const totalPages = Math.max(pages, 1);

    const isFirst = page <= 1;
    const isLast = page >= totalPages;

    return (
        <nav
            aria-label={label}
            className={cn("flex items-center justify-between gap-4", className)}
        >
            <div className="flex items-center gap-3">
                <Button
                    variant="secondary"
                    size="sm"
                    ariaDisabled={isFirst}
                    onClick={() => !isFirst && onPageChange(page - 1)}
                >
                    <ArrowLeftIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                    />
                    Previous
                </Button>
                <Button
                    variant="secondary"
                    size="sm"
                    ariaDisabled={isLast}
                    onClick={() => !isLast && onPageChange(page + 1)}
                >
                    Next
                    <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
            </div>
            <p className="text-foreground text-sm font-medium">
                Page {Math.min(page, totalPages)} of {totalPages}
            </p>
        </nav>
    );
}

export { Pagination };
