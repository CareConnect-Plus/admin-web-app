"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";

import { cn } from "@/lib/utils";

/**
 * A group of radios (role="radiogroup"). Arrow keys move and select; the
 * group is one tab stop. Name it with `aria-labelledby`.
 */
function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
    return (
        <RadioGroupPrimitive
            data-slot="radio-group"
            className={cn("flex flex-col gap-3", className)}
            {...props}
        />
    );
}

/**
 * A 16px radio. Renders a span (role="radio") so a wrapping <label> names it.
 * The border uses `input` (3:1); checked uses `primary`.
 */
function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
    return (
        <RadioPrimitive.Root
            data-slot="radio"
            className={cn(
                "peer border-input bg-background focus-ring inline-flex size-4 shrink-0 items-center justify-center rounded-full border shadow-xs transition-colors",
                "hover:border-input-hover",
                "data-checked:border-primary",
                "data-disabled:border-border data-disabled:bg-muted data-disabled:cursor-not-allowed data-disabled:shadow-none",
                className,
            )}
            {...props}
        >
            <RadioPrimitive.Indicator
                data-slot="radio-indicator"
                className="bg-primary data-disabled:bg-disabled size-2 rounded-full"
            />
        </RadioPrimitive.Root>
    );
}

export { RadioGroup, RadioGroupItem };
