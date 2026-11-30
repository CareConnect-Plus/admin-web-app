import * as React from "react";

import { cn } from "@/lib/utils";

/** A multi line input with the same states as `Input`. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                "border-input bg-background text-foreground placeholder:text-placeholder min-h-24 w-full min-w-0 resize-y rounded-md border px-3.5 py-2.5 text-sm shadow-xs transition-colors",
                "enabled:not-aria-invalid:hover:border-input-hover not-aria-invalid:focus-visible:border-primary focus-ring",
                "aria-invalid:border-danger",
                "disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none",
                className,
            )}
            {...props}
        />
    );
}

export { Textarea };
