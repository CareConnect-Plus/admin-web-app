"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckIcon, MinusIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A 16px checkbox. Renders a span (role="checkbox") so a wrapping <label>
 * names it. Checked uses `primary`; the border uses `input` (3:1).
 */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
    return (
        <CheckboxPrimitive.Root
            data-slot="checkbox"
            className={cn(
                "peer border-input bg-background text-primary-foreground focus-ring inline-flex size-4 shrink-0 items-center justify-center rounded-sm border shadow-xs transition-colors",
                "hover:border-input-hover",
                "data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary",
                "aria-invalid:border-danger",
                "data-disabled:border-border data-disabled:bg-muted data-disabled:cursor-not-allowed data-disabled:shadow-none",
                className,
            )}
            {...props}
        >
            <CheckboxPrimitive.Indicator
                data-slot="checkbox-indicator"
                className="flex items-center justify-center [&_svg]:size-3"
                render={(indicatorProps, state) => (
                    <span {...indicatorProps}>
                        {state.indeterminate ? (
                            <MinusIcon aria-hidden="true" strokeWidth={3} />
                        ) : (
                            <CheckIcon aria-hidden="true" strokeWidth={3} />
                        )}
                    </span>
                )}
            />
        </CheckboxPrimitive.Root>
    );
}

export { Checkbox };
