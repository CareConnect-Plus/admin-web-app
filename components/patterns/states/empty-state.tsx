import * as React from "react";
import { cn } from "@/lib/utils";

type StateTone = "neutral" | "danger";

/** A lucide icon, or any SVG icon component that takes a class name. */
export type StateIcon = React.ComponentType<{ className?: string }>;

type StatePanelProps = {
    icon: StateIcon;
    title: string;
    text?: React.ReactNode;
    /** A button or link, such as "Create role". */
    action?: React.ReactNode;
    tone?: StateTone;
    /** `panel` is the 296px block inside a dashboard card. Default `page`. */
    size?: "page" | "panel";
    className?: string;
};

/**
 * The shared layout for empty, no results and error panels: an icon in a
 * soft circle, a title, supporting text and an optional action, centred.
 */
function StatePanel({
    icon: Icon,
    title,
    text,
    action,
    tone = "neutral",
    size = "page",
    className,
}: StatePanelProps) {
    const panel = size === "panel";

    return (
        <div
            data-slot="state-panel"
            className={cn(
                "flex flex-col items-center justify-center px-6 text-center",
                panel ? "min-h-74 gap-3" : "gap-6 py-16",
                className,
            )}
        >
            <div className="flex flex-col items-center gap-3">
                <span
                    aria-hidden="true"
                    className={cn(
                        "flex size-12 items-center justify-center rounded-full",
                        tone === "danger"
                            ? "bg-danger-tint text-danger"
                            : "bg-muted text-foreground",
                    )}
                >
                    <Icon className="size-6" />
                </span>
                <p
                    className={cn(
                        "text-foreground font-semibold text-balance",
                        panel ? "text-lg leading-[normal]" : "text-base",
                    )}
                >
                    {title}
                </p>
                {text && (
                    <p
                        className={cn(
                            "text-muted-foreground text-sm",
                            panel
                                ? "-mt-1 max-w-95 leading-[normal]"
                                : "max-w-sm text-pretty",
                        )}
                    >
                        {text}
                    </p>
                )}
            </div>
            {action}
        </div>
    );
}

export type EmptyStateProps = Omit<StatePanelProps, "tone">;

/** Nothing here yet (no filters applied). Follows the Figma empty state. */
function EmptyState(props: EmptyStateProps) {
    return <StatePanel {...props} />;
}

export { EmptyState, StatePanel };
export type { StatePanelProps };
