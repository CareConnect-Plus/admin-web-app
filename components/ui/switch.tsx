"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

import { cn } from "@/lib/utils";

function Switch({
    className,
    size = "default",
    ...props
}: SwitchPrimitive.Root.Props & {
    size?: "sm" | "default";
}) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            data-size={size}
            className={cn(
                "peer group/switch focus-ring relative inline-flex shrink-0 items-center rounded-full border-2 border-transparent transition-colors",
                // A larger hit area without changing the visual size.
                "after:absolute after:-inset-x-3 after:-inset-y-2",
                "data-[size=default]:h-6 data-[size=default]:w-11 data-[size=sm]:h-5 data-[size=sm]:w-9",
                "data-checked:bg-primary data-unchecked:bg-input",
                "aria-invalid:outline-danger aria-invalid:outline-2 aria-invalid:outline-offset-2",
                "data-disabled:bg-disabled data-disabled:cursor-not-allowed",
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className="bg-background pointer-events-none block rounded-full shadow-sm transition-transform group-data-[size=default]/switch:size-5 group-data-[size=sm]/switch:size-4 group-data-[size=default]/switch:data-checked:translate-x-5 group-data-[size=sm]/switch:data-checked:translate-x-4 data-unchecked:translate-x-0"
            />
        </SwitchPrimitive.Root>
    );
}

export { Switch };
