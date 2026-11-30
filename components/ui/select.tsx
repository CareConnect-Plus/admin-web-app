"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/*
 * Styled Base UI Select parts. The trigger looks like an Input; the popup
 * matches the popover (white, rounded-xl, shadow-xl, layer 40).
 */

const Select = SelectPrimitive.Root;

function SelectTrigger({
    className,
    children,
    ...props
}: SelectPrimitive.Trigger.Props) {
    return (
        <SelectPrimitive.Trigger
            data-slot="select-trigger"
            className={cn(
                "border-input bg-background text-foreground focus-ring flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-md border px-3.5 text-left text-sm shadow-xs transition-colors select-none",
                "not-aria-invalid:not-data-disabled:hover:border-input-hover not-aria-invalid:data-popup-open:border-primary",
                "aria-invalid:border-danger",
                "data-disabled:border-border data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:cursor-not-allowed data-disabled:shadow-none",
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon className="text-muted-foreground flex shrink-0">
                <ChevronDownIcon aria-hidden="true" className="size-4" />
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
    return (
        <SelectPrimitive.Value
            data-slot="select-value"
            className={cn(
                "data-placeholder:text-placeholder truncate",
                className,
            )}
            {...props}
        />
    );
}

function SelectContent({
    className,
    children,
    ...props
}: SelectPrimitive.Popup.Props) {
    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Positioner
                sideOffset={6}
                alignItemWithTrigger={false}
                className="isolate z-40 outline-none select-none"
            >
                <SelectPrimitive.Popup
                    data-slot="select-content"
                    className={cn(
                        "border-border bg-popover text-popover-foreground max-h-(--available-height) max-w-[min(360px,calc(100vw-2rem))] min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-xl border p-1 shadow-xl outline-none",
                        "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 duration-150",
                        className,
                    )}
                    {...props}
                >
                    <SelectPrimitive.List>{children}</SelectPrimitive.List>
                </SelectPrimitive.Popup>
            </SelectPrimitive.Positioner>
        </SelectPrimitive.Portal>
    );
}

function SelectItem({
    className,
    children,
    ...props
}: SelectPrimitive.Item.Props) {
    return (
        <SelectPrimitive.Item
            data-slot="select-item"
            className={cn(
                "text-foreground grid cursor-default grid-cols-[1fr_1rem] items-center gap-2 rounded-md px-3 py-2 text-sm outline-none select-none",
                "data-highlighted:bg-muted data-selected:font-medium",
                "data-disabled:text-disabled-foreground data-disabled:cursor-not-allowed",
                className,
            )}
            {...props}
        >
            <SelectPrimitive.ItemText className="truncate">
                {children}
            </SelectPrimitive.ItemText>
            <SelectPrimitive.ItemIndicator className="text-primary flex">
                <CheckIcon aria-hidden="true" className="size-4" />
            </SelectPrimitive.ItemIndicator>
        </SelectPrimitive.Item>
    );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
