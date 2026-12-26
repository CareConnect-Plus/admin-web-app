import * as React from "react";
import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type AlertTone = "danger" | "warning" | "info" | "neutral";

const toneStyles: Record<
    AlertTone,
    {
        surface: string;
        icon: string;
        Icon: React.ComponentType<React.ComponentProps<"svg">>;
        role: "alert" | "status";
    }
> = {
    danger: {
        surface: "border-danger-border bg-danger-tint",
        icon: "text-danger",
        Icon: CircleAlertIcon,
        role: "alert",
    },
    warning: {
        surface: "border-warning-border bg-warning-tint",
        icon: "text-warning",
        Icon: TriangleAlertIcon,
        role: "status",
    },
    info: {
        surface: "border-info-border bg-info-tint",
        icon: "text-info",
        Icon: InfoIcon,
        role: "status",
    },
    // A standing rule rather than a problem, such as "Open until formally
    // signed off" on an incident (spec 0011).
    neutral: {
        surface: "border-border bg-card",
        icon: "text-foreground",
        Icon: CircleAlertIcon,
        role: "status",
    },
};

type AlertProps = Omit<React.ComponentProps<"div">, "role" | "title"> & {
    tone?: AlertTone;
    /** A bold first line, such as "Payout paused". The children follow it. */
    title?: React.ReactNode;
    /** A button at the right, such as "Convert to manual invoice". */
    action?: React.ReactNode;
};

/**
 * An inline message for a problem no single field owns (wrong credentials,
 * a locked account, an expired code). The icon plus the text carry the tone,
 * never colour alone. `danger` is announced at once (`role="alert"`),
 * `warning`, `info` and `neutral` politely (`role="status"`). It is announced, never focused.
 *
 * To announce the same message twice in a row, remount it with a `key`
 * (for example `key={formik.submitCount}`).
 */
function Alert({
    tone = "danger",
    title,
    action,
    className,
    children,
    ...props
}: AlertProps) {
    const { surface, icon, Icon, role } = toneStyles[tone];

    return (
        <div
            data-slot="alert"
            data-tone={tone}
            role={role}
            className={cn(
                "text-foreground flex items-start gap-3 rounded-md border px-4 py-3 text-sm",
                surface,
                className,
            )}
            {...props}
        >
            <Icon
                aria-hidden="true"
                className={cn("mt-0.5 size-4 shrink-0", icon)}
            />
            <p className="min-w-0 flex-1 text-pretty">
                {title && <span className="block font-semibold">{title}</span>}
                {children}
            </p>
            {action && <div className="shrink-0 self-center">{action}</div>}
        </div>
    );
}

export { Alert };
export type { AlertProps, AlertTone };
