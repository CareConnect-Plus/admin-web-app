"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";

import { cn } from "@/lib/utils";

/** Mounted once in app/layout.tsx so tooltips share one open delay. */
function TooltipProvider({
    delay = 300,
    ...props
}: TooltipPrimitive.Provider.Props) {
    return <TooltipPrimitive.Provider delay={delay} {...props} />;
}

function Tooltip(props: TooltipPrimitive.Root.Props) {
    return <TooltipPrimitive.Root {...props} />;
}

/**
 * Base UI tracks the trigger by its `id`. An `id` on the `render` element
 * would override the DOM id without telling Base UI, and the tooltip would
 * never open, so we lift it onto the trigger.
 */
function TooltipTrigger({
    id,
    render,
    ...props
}: TooltipPrimitive.Trigger.Props) {
    const renderId = React.isValidElement<{ id?: string }>(render)
        ? render.props.id
        : undefined;

    return (
        <TooltipPrimitive.Trigger
            data-slot="tooltip-trigger"
            id={id ?? renderId}
            render={render}
            {...props}
        />
    );
}

/**
 * Dark tooltip, 12/18 text, at most 280px wide. It stays open while hovered,
 * and Escape closes it (Base UI defaults).
 */
function TooltipContent({
    className,
    side = "top",
    sideOffset = 8,
    children,
    ...props
}: TooltipPrimitive.Popup.Props &
    Pick<TooltipPrimitive.Positioner.Props, "side" | "sideOffset">) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                className="z-40"
            >
                <TooltipPrimitive.Popup
                    data-slot="tooltip-content"
                    className={cn(
                        "bg-tooltip text-tooltip-foreground max-w-[280px] rounded-md px-3 py-2 text-xs font-medium text-balance shadow-xl",
                        "origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
                        className,
                    )}
                    {...props}
                >
                    {children}
                </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
    );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
