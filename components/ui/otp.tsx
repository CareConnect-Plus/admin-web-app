"use client";

import { OTPField } from "@base-ui/react/otp-field";

import { cn } from "@/lib/utils";

/** The slot row. Digits only by default (Base UI `validationType="numeric"`). */
function Otp({ className, ...props }: OTPField.Root.Props) {
    return (
        <OTPField.Root
            data-slot="otp"
            className={cn("flex w-full items-center gap-2", className)}
            {...props}
        />
    );
}

/** One 48px slot, styled like the Input. The active slot shows the outline. */
function OtpSlot({ className, ...props }: OTPField.Input.Props) {
    return (
        <OTPField.Input
            data-slot="otp-slot"
            className={cn(
                "border-input bg-background text-foreground focus-ring h-12 w-full min-w-0 flex-1 rounded-md border text-center text-lg font-medium shadow-xs transition-colors",
                "enabled:not-aria-invalid:hover:border-input-hover not-aria-invalid:focus-visible:border-primary",
                "aria-invalid:border-danger",
                "disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:shadow-none",
                className,
            )}
            {...props}
        />
    );
}

export { Otp, OtpSlot };
