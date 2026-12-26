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
    className,
}: StatePanelProps) {
    return (
        <div
            data-slot="state-panel"
            className={cn(
                "flex flex-col items-center justify-center gap-6 px-6 py-16 text-center",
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
                <p className="text-foreground text-base font-semibold text-balance">
                    {title}
                </p>
                {text && (
                    <p className="text-muted-foreground max-w-sm text-sm text-pretty">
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
