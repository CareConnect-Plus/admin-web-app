import { Loader2Icon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A standalone loading indicator, announced as "Loading". Inside a button use
 * the Button `loading` prop instead. Motion stops under prefers-reduced-motion.
 */
function Spinner({
    className,
    "aria-label": ariaLabel = "Loading",
    ...props
}: React.ComponentProps<"svg">) {
    return (
        <Loader2Icon
            data-slot="spinner"
            role="status"
            aria-label={ariaLabel}
            className={cn("size-4 animate-spin", className)}
            {...props}
        />
    );
}

export { Spinner };
