"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SideSheetProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The sheet's heading, also its accessible name. */
    title: string;
    description?: React.ReactNode;
    /** Pinned under the scrolling body, such as Cancel and Save. */
    footer?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
    /** Overrides the title's type size, such as the 20px New Message title. */
    titleClassName?: string;
    /** Overrides the footer, such as `border-t-0` where the Figma draws no rule. */
    footerClassName?: string;
    /** A rule under the header, as on the Figma New Message panel. */
    divided?: boolean;
    /** Takes focus on close when the control that opened the sheet is gone. */
    returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/**
 * The Figma "Modal" that slides in from the right over a dimmed page: a
 * 768px panel with a title, a close button, a scrolling body and an optional
 * pinned footer. A modal dialog, so focus moves in on open and back to the
 * trigger on close; Escape and an outside click close it.
 */
function SideSheet({
    open,
    onOpenChange,
    title,
    description,
    footer,
    children,
    className,
    titleClassName,
    footerClassName,
    divided = false,
    returnFocusTo,
}: SideSheetProps) {
    const openerRef = React.useRef<Element | null>(null);

    // Runs before focus moves into the sheet, so this is what opened it.
    React.useLayoutEffect(() => {
        if (open) openerRef.current = document.activeElement;
    }, [open]);

    const finalFocus = () => {
        const opener = openerRef.current;
        if (opener?.isConnected && opener !== document.body) return true;
        return returnFocusTo?.current ?? true;
    };

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Backdrop className="bg-overlay/70 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 duration-150" />
                <DialogPrimitive.Popup
                    finalFocus={returnFocusTo && finalFocus}
                    className={cn(
                        "bg-card data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right fixed inset-y-0 right-0 z-50 flex w-[768px] max-w-full flex-col overflow-hidden rounded-l-2xl shadow-xl duration-200 outline-none",
                        className,
                    )}
                >
                    <div
                        className={cn(
                            "relative flex flex-col gap-1 px-6 pt-6 pr-14 pb-5",
                            divided && "border-border mb-6 border-b pb-6",
                        )}
                    >
                        <DialogPrimitive.Title
                            className={cn(
                                "text-foreground text-2xl font-semibold",
                                titleClassName,
                            )}
                        >
                            {title}
                        </DialogPrimitive.Title>
                        {description && (
                            <DialogPrimitive.Description className="text-muted-foreground text-sm">
                                {description}
                            </DialogPrimitive.Description>
                        )}
                        <DialogPrimitive.Close
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close"
                                    className="text-muted-foreground absolute top-5 right-5"
                                />
                            }
                        >
                            <XIcon aria-hidden="true" className="size-5" />
                        </DialogPrimitive.Close>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
                        {children}
                    </div>
                    {footer && (
                        <div
                            className={cn(
                                "border-border flex flex-wrap justify-end gap-3 border-t px-6 py-4",
                                footerClassName,
                            )}
                        >
                            {footer}
                        </div>
                    )}
                </DialogPrimitive.Popup>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

export { SideSheet };
export type { SideSheetProps };
