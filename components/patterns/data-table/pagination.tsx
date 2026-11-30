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
    className?: string;
};

/**
 * Previous and Next plus "Page X of Y", as in the Figma. Hidden when there is
 * one page or none. The ends use `ariaDisabled`, so focus stays on the button
 * that was just pressed even when it becomes disabled.
 */
function Pagination({
    page,
    totalPages,
    onPageChange,
    label = "Pagination",
    className,
}: PaginationProps) {
    if (totalPages <= 1) return null;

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
