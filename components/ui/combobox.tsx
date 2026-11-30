"use client";

import * as React from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/*
 * Styled Base UI Combobox parts. The input group looks like an Input; the
 * popup matches the popover.
 */

const Combobox = ComboboxPrimitive.Root;

function ComboboxInputGroup({
    className,
    children,
    ...props
}: ComboboxPrimitive.InputGroup.Props) {
    return (
        <ComboboxPrimitive.InputGroup
            data-slot="combobox-input-group"
            className={cn(
                "border-input bg-background flex h-10 w-full items-center gap-1 rounded-md border pr-1.5 pl-3.5 shadow-xs transition-colors",
                "has-[input[aria-invalid=true]]:border-danger",
                "not-has-[input[aria-invalid=true]]:not-has-[input:disabled]:hover:border-input-hover",
                "outline-ring not-has-[input[aria-invalid=true]]:has-[input:focus-visible]:border-primary has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid",
                "has-[input:disabled]:border-border has-[input:disabled]:bg-muted has-[input:disabled]:shadow-none",
                className,
            )}
            {...props}
        >
            {children}
        </ComboboxPrimitive.InputGroup>
    );
}

function ComboboxInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
    return (
        <ComboboxPrimitive.Input
            data-slot="combobox-input"
            className={cn(
                "text-foreground placeholder:text-placeholder disabled:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-sm outline-none disabled:cursor-not-allowed",
                className,
            )}
            {...props}
        />
    );
}

const iconButton =
    "text-muted-foreground hover:bg-muted hover:text-foreground focus-ring flex size-7 shrink-0 items-center justify-center rounded-sm transition-colors data-disabled:pointer-events-none";

function ComboboxClear(props: ComboboxPrimitive.Clear.Props) {
    return (
        <ComboboxPrimitive.Clear
            aria-label="Clear selection"
            className={iconButton}
            {...props}
        >
            <XIcon aria-hidden="true" className="size-4" />
        </ComboboxPrimitive.Clear>
    );
}

function ComboboxTrigger(props: ComboboxPrimitive.Trigger.Props) {
    return (
        <ComboboxPrimitive.Trigger
            aria-label="Show options"
            className={iconButton}
            {...props}
        >
            <ChevronDownIcon aria-hidden="true" className="size-4" />
        </ComboboxPrimitive.Trigger>
    );
}

function ComboboxContent({
    className,
    children,
    ...props
}: ComboboxPrimitive.Popup.Props) {
    return (
        <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
                sideOffset={6}
                className="isolate z-40 outline-none"
            >
                <ComboboxPrimitive.Popup
                    data-slot="combobox-content"
                    className={cn(
                        "border-border bg-popover text-popover-foreground max-h-[min(var(--available-height),22rem)] w-(--anchor-width) max-w-[min(360px,calc(100vw-2rem))] origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl border p-1 shadow-xl outline-none",
                        "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 duration-150",
                        className,
                    )}
                    {...props}
                >
                    {children}
                </ComboboxPrimitive.Popup>
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    );
}

function ComboboxItem({
    className,
    children,
    ...props
}: ComboboxPrimitive.Item.Props) {
    return (
        <ComboboxPrimitive.Item
            data-slot="combobox-item"
            className={cn(
                "text-foreground grid cursor-default grid-cols-[1fr_1rem] items-center gap-2 rounded-md px-3 py-2 text-sm outline-none select-none",
                "data-highlighted:bg-muted data-selected:font-medium",
                "data-disabled:text-disabled-foreground data-disabled:cursor-not-allowed",
                className,
            )}
            {...props}
        >
            <span className="truncate">{children}</span>
            <ComboboxPrimitive.ItemIndicator className="text-primary flex">
                <CheckIcon aria-hidden="true" className="size-4" />
            </ComboboxPrimitive.ItemIndicator>
        </ComboboxPrimitive.Item>
    );
}

/** Status and empty messages inside the popup (searching, no matches, errors). */
function ComboboxMessage({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            className={cn(
                "text-muted-foreground flex items-center gap-2 px-3 py-2 text-sm",
                className,
            )}
            {...props}
        />
    );
}

const ComboboxList = ComboboxPrimitive.List;
const ComboboxStatus = ComboboxPrimitive.Status;
const ComboboxEmpty = ComboboxPrimitive.Empty;

export {
    Combobox,
    ComboboxClear,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxInputGroup,
    ComboboxItem,
    ComboboxList,
    ComboboxMessage,
    ComboboxStatus,
    ComboboxTrigger,
};
