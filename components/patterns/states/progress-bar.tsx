import { cn } from "@/lib/utils";

/**
 * A thin indeterminate bar along the top of a data region while it refetches.
 * Decorative: the region carries aria-busy and its own status message.
 */
function ProgressBar({ className }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            data-slot="progress-bar"
            className={cn(
                "bg-brand-tint absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden",
                className,
            )}
        >
            <div className="bg-primary animate-progress h-full w-1/3" />
        </div>
    );
}

export { ProgressBar };
