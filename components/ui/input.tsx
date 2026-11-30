import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
    return (
        <InputPrimitive
            type={type}
            data-slot="input"
            className={cn(
                "border-input bg-background text-foreground placeholder:text-placeholder h-10 w-full min-w-0 rounded-md border px-3.5 text-sm shadow-xs transition-colors",
                "enabled:not-aria-invalid:hover:border-input-hover not-aria-invalid:focus-visible:border-primary focus-ring",
                "aria-invalid:border-danger",
                "disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none",
                "file:text-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium",
                className,
            )}
            {...props}
        />
    );
}

export { Input };
