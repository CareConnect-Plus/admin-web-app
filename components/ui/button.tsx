"use client";

import * as React from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon } from "lucide-react";

import { cn } from "@/lib/utils";

/*
 * Disabled looks use `!` so they win over hover and active, which matters for
 * `ariaDisabled` buttons: they stay hoverable (for the DisabledReason tooltip)
 * but must keep the disabled look.
 */
const buttonStyles = cva(
    [
        "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-colors select-none focus-ring",
        // Every button shows the hand cursor, except while disabled or busy.
        "cursor-pointer data-disabled:cursor-not-allowed aria-busy:cursor-progress",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // Loading swaps the leading icon (or the only icon) for the spinner.
        "data-loading:[&>[data-icon=inline-start]]:hidden",
    ],
    {
        variants: {
            variant: {
                primary:
                    "bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover active:translate-y-px active:bg-primary-hover data-disabled:translate-y-0! data-disabled:bg-disabled! data-disabled:text-primary-foreground! data-disabled:shadow-none!",
                secondary:
                    "border-input bg-secondary text-secondary-foreground shadow-xs hover:bg-muted active:bg-pressed aria-expanded:bg-muted data-disabled:border-border! data-disabled:bg-secondary! data-disabled:text-disabled-foreground! data-disabled:shadow-none!",
                ghost: "bg-transparent text-foreground hover:bg-muted active:bg-pressed aria-expanded:bg-muted data-disabled:bg-transparent! data-disabled:text-disabled-foreground!",
                destructive:
                    "bg-destructive text-primary-foreground shadow-xs hover:bg-destructive-hover active:translate-y-px active:bg-destructive-hover data-disabled:translate-y-0! data-disabled:bg-disabled! data-disabled:text-primary-foreground! data-disabled:shadow-none!",
                "destructive-outline":
                    "border-danger bg-background text-danger shadow-xs hover:bg-danger-tint active:bg-danger-tint data-disabled:border-border! data-disabled:bg-background! data-disabled:text-disabled-foreground! data-disabled:shadow-none!",
                link: "h-auto! rounded-sm border-0 bg-transparent p-0! text-primary underline-offset-4 hover:underline data-disabled:text-disabled-foreground! data-disabled:no-underline!",
            },
            size: {
                sm: "h-9 px-3",
                md: "h-10 px-3.5",
                lg: "h-11 px-4",
                "icon-sm": "size-9",
                "icon-md": "size-10",
                "icon-lg": "size-11",
            },
        },
        compoundVariants: [
            {
                size: ["icon-sm", "icon-md", "icon-lg"],
                className:
                    "data-loading:[&>svg:not([data-slot=button-spinner])]:hidden",
            },
        ],
        defaultVariants: {
            variant: "primary",
            size: "md",
        },
    },
);

/**
 * The button classes, merged so a variant's border colour replaces the base
 * `border-transparent`. Without the merge, a link styled as a secondary
 * button (`<Link className={buttonVariants(...)}>`) lost its border.
 */
const buttonVariants = (...args: Parameters<typeof buttonStyles>) =>
    cn(buttonStyles(...args));

type ButtonVariant = NonNullable<VariantProps<typeof buttonStyles>["variant"]>;
type TextSize = "sm" | "md" | "lg";
type IconSize = "icon-sm" | "icon-md" | "icon-lg";

type ButtonBaseProps = Omit<ButtonPrimitive.Props, "className"> & {
    className?: string;
    variant?: ButtonVariant;
    /** Shows a spinner in place of the leading icon, sets aria-busy, ignores clicks. */
    loading?: boolean;
    /**
     * Disabled look and no action, but stays focusable (aria-disabled="true"),
     * so DisabledReason can explain why. Prefer this over `disabled` for state
     * based blocks.
     */
    ariaDisabled?: boolean;
};

/** Icon only buttons are square and must carry an aria-label. */
type ButtonProps =
    | (ButtonBaseProps & { size?: TextSize })
    | (ButtonBaseProps & { size: IconSize; "aria-label": string });

function Button({
    className,
    variant = "primary",
    size = "md",
    loading = false,
    ariaDisabled = false,
    disabled,
    focusableWhenDisabled,
    onClick,
    children,
    ...props
}: ButtonProps) {
    const handleClick: ButtonPrimitive.Props["onClick"] = event => {
        if (loading) {
            // Blocks the click and any form submit it would trigger.
            event.preventDefault();
            return;
        }
        onClick?.(event);
    };

    return (
        <ButtonPrimitive
            data-slot="button"
            data-loading={loading || undefined}
            aria-busy={loading || undefined}
            disabled={disabled || ariaDisabled}
            focusableWhenDisabled={ariaDisabled || focusableWhenDisabled}
            className={cn(buttonVariants({ variant, size }), className)}
            onClick={handleClick}
            {...props}
        >
            {loading && (
                <Loader2Icon
                    data-slot="button-spinner"
                    aria-hidden="true"
                    className="animate-spin"
                />
            )}
            {children}
        </ButtonPrimitive>
    );
}

export { Button, buttonVariants };
export type { ButtonProps, ButtonVariant };
