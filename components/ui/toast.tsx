"use client";

import * as React from "react";
import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import {
    CircleAlertIcon,
    CircleCheckIcon,
    InfoIcon,
    TriangleAlertIcon,
    XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** The app wide toast manager. Call it through `notify` in lib/notify.ts. */
const toast = ToastPrimitive.createToastManager();

type ToastTone = "success" | "error" | "warning" | "info" | "neutral";

const toneStyles: Record<ToastTone, { surface: string; icon: string }> = {
    success: {
        surface: "border-success-border bg-success-tint",
        icon: "text-success",
    },
    error: {
        surface: "border-danger-border bg-danger-tint",
        icon: "text-danger",
    },
    warning: {
        surface: "border-warning-border bg-warning-tint",
        icon: "text-warning",
    },
    info: { surface: "border-info-border bg-info-tint", icon: "text-info" },
    neutral: {
        surface: "border-neutral-border bg-neutral-tint",
        icon: "text-neutral",
    },
};

const toneIcons: Record<
    ToastTone,
    React.ComponentType<React.ComponentProps<"svg">>
> = {
    success: CircleCheckIcon,
    error: CircleAlertIcon,
    warning: TriangleAlertIcon,
    info: InfoIcon,
    neutral: InfoIcon,
};

function toneOf(type: string | undefined): ToastTone {
    return type && type in toneStyles ? (type as ToastTone) : "neutral";
}

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
    return <ToastPrimitive.Provider {...props} />;
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
    return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />;
}

/** Top right, layered above dialogs (60). Base UI labels it "Notifications". */
function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
    return (
        <ToastPrimitive.Viewport
            data-slot="toast-viewport"
            className={cn(
                "focus-ring fixed top-4 right-4 z-60 w-[calc(100vw-2rem)] max-w-sm outline-none",
                className,
            )}
            {...props}
        />
    );
}

/*
 * Stacks downward from the top right: the newest toast sits in front, older
 * ones peek out below it, and the list fans out on hover or focus.
 */
function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
    return (
        <ToastPrimitive.Root
            data-slot="toast"
            swipeDirection={["up", "right"]}
            className={cn(
                "group/toast focus-ring pointer-events-auto absolute top-0 right-0 z-[calc(1000-var(--toast-index))] w-full origin-top rounded-xl border shadow-xl outline-none select-none",
                "[--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)+calc(var(--toast-index)*var(--gap))+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))]",
                "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+(var(--toast-index)*var(--peek))+(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_400ms_cubic-bezier(0.22,1,0.36,1),opacity_400ms,height_150ms]",
                "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
                "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
                "data-limited:opacity-0 data-starting-style:[transform:translateY(-150%)]",
                "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(-150%)]",
                "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
                "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
                className,
            )}
            {...props}
        />
    );
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
    return (
        <ToastPrimitive.Content
            data-slot="toast-content"
            className={cn(
                "flex h-full items-start gap-3 overflow-hidden px-4 py-3 transition-opacity duration-200 data-behind:opacity-0 data-expanded:opacity-100",
                className,
            )}
            {...props}
        />
    );
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
    return (
        <ToastPrimitive.Title
            data-slot="toast-title"
            className={cn(
                "text-foreground text-sm font-semibold wrap-break-word",
                className,
            )}
            {...props}
        />
    );
}

function ToastDescription({
    className,
    ...props
}: ToastPrimitive.Description.Props) {
    return (
        <ToastPrimitive.Description
            data-slot="toast-description"
            className={cn(
                "text-subtle-foreground text-sm wrap-break-word",
                className,
            )}
            {...props}
        />
    );
}

function ToastAction({
    className,
    render = <Button variant="secondary" size="sm" />,
    ...props
}: ToastPrimitive.Action.Props) {
    return (
        <ToastPrimitive.Action
            data-slot="toast-action"
            render={render}
            className={cn("shrink-0", className)}
            {...props}
        />
    );
}

function ToastClose({
    className,
    children,
    render = (
        <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close notification"
        />
    ),
    ...props
}: ToastPrimitive.Close.Props) {
    return (
        <ToastPrimitive.Close
            data-slot="toast-close"
            aria-label="Close notification"
            render={render}
            className={cn(
                "text-subtle-foreground hover:text-foreground -my-1.5 -mr-1.5 shrink-0 hover:bg-transparent active:bg-transparent",
                className,
            )}
            {...props}
        >
            {children ?? <XIcon aria-hidden="true" />}
        </ToastPrimitive.Close>
    );
}

/*
 * Solid, as in the Figma toast (frame 4064:41227): the circle or triangle is
 * filled with the tone and the mark inside it is white.
 */
const solidIcon =
    "[&>circle]:fill-current [&>line]:stroke-white [&>path]:stroke-white";

function ToastIcon({ tone }: { tone: ToastTone }) {
    const Icon = toneIcons[tone];
    return (
        <Icon
            data-slot="toast-icon"
            aria-hidden="true"
            className={cn(
                "mt-0.5 size-5 shrink-0",
                solidIcon,
                // The warning triangle is a path, not a circle.
                tone === "warning" &&
                    "[&>path:first-child]:fill-current [&>path:first-child]:stroke-current",
                toneStyles[tone].icon,
            )}
        />
    );
}

function ToastList() {
    const { toasts } = ToastPrimitive.useToastManager();

    return toasts.map(toastItem => {
        const tone = toneOf(toastItem.type);
        return (
            <Toast
                key={toastItem.id}
                toast={toastItem}
                className={toneStyles[tone].surface}
            >
                <ToastContent>
                    <ToastIcon tone={tone} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <ToastTitle />
                        <ToastDescription />
                    </div>
                    {toastItem.actionProps && <ToastAction />}
                    <ToastClose />
                </ToastContent>
            </Toast>
        );
    });
}

/** Mount once in the root layout, around the app. At most 3 toasts show. */
function Toaster({
    children,
    toastManager = toast,
    limit = 3,
    ...props
}: ToastPrimitive.Provider.Props) {
    return (
        <ToastProvider toastManager={toastManager} limit={limit} {...props}>
            {children}
            <ToastPortal>
                <ToastViewport>
                    <ToastList />
                </ToastViewport>
            </ToastPortal>
        </ToastProvider>
    );
}

const createToastManager = ToastPrimitive.createToastManager;
const useToastManager = ToastPrimitive.useToastManager;

export {
    Toaster,
    Toast,
    ToastAction,
    ToastClose,
    ToastContent,
    ToastDescription,
    ToastPortal,
    ToastProvider,
    ToastTitle,
    ToastViewport,
    createToastManager,
    toast,
    useToastManager,
};
export type { ToastTone };
