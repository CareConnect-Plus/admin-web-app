import { cn } from "@/lib/utils";

/**
 * A decorative placeholder block, hidden from assistive tech. The data region
 * that holds skeletons carries aria-busy and a visually hidden "Loading" status.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="skeleton"
            aria-hidden="true"
            className={cn("bg-skeleton animate-pulse rounded-md", className)}
            {...props}
        />
    );
}

export { Skeleton };
