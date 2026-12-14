"use client";

import { Badge } from "@/components/ui/badge";
import { sessionStatusBadge } from "@/features/sessions/status";
import { formatActivityTime, formatDateTime } from "@/lib/format";

/** Shown in muted text where the backend recorded no value (AC-3, AC-10). */
export const NOT_RECORDED = "Not recorded";

export function NotRecorded() {
    return <span className="text-muted-foreground">{NOT_RECORDED}</span>;
}

/** The value, or "Not recorded" in muted text when it is null or blank. */
export function orNotRecorded(value: string | null | undefined) {
    return value?.trim() ? value : <NotRecorded />;
}

/** A dot badge: green Active, or the ended status by name in neutral (AC-3). */
export function SessionStatusBadge({
    status,
    size,
}: {
    status: string;
    size?: "sm" | "md";
}) {
    const { label, tone } = sessionStatusBadge(status);
    return (
        <Badge tone={tone} dot size={size}>
            {label}
        </Badge>
    );
}

/** Marks the caller's own session (AC-4). */
export function ThisDeviceBadge() {
    return <Badge tone="neutral">This device</Badge>;
}

/**
 * "2 mins ago", re-rendered on a 30 second tick even if the data is unchanged
 * (AC-9). `now` comes from one `useNow()` per screen, so every row agrees.
 */
export function RelativeTime({ value, now }: { value: string; now: number }) {
    return (
        <time dateTime={value} title={formatDateTime(value)}>
            {formatActivityTime(value, now)}
        </time>
    );
}

/** The name, or the email when the backend has no name (AC-3). */
export function displayName(user: { fullName: string | null; email: string }) {
    return user.fullName?.trim() || user.email;
}
