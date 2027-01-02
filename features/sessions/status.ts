import type { BadgeTone } from "@/components/ui/badge";
import type {
    SessionEndedReason,
    SessionListStatus,
    SessionStatus,
} from "@/features/sessions/types";
import { humanizeEnum } from "@/lib/format";

/*
 * The one place that maps session states to tabs, labels and tones (spec
 * 0008 data model). Ended statuses keep their own names, never one
 * "Inactive" (AC-3).
 */

export const SESSION_TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
] as const;

export type SessionTab = (typeof SESSION_TABS)[number]["value"];

export const SESSION_TAB_VALUES = SESSION_TABS.map(tab => tab.value);

/** What each tab sends as `status` (AC-2). */
export const STATUS_BY_TAB: Record<SessionTab, SessionListStatus> = {
    all: "ALL",
    active: "ACTIVE",
    inactive: "ENDED",
};

/** The ended statuses the Filters popover offers (AC-6). */
export const ENDED_STATUSES = [
    "LOGGED_OUT",
    "EXPIRED",
    "TERMINATED",
    "REVOKED",
] as const satisfies readonly SessionStatus[];

export type EndedStatus = (typeof ENDED_STATUSES)[number];

const STATUS_LABELS: Record<SessionStatus, string> = {
    ACTIVE: "Active",
    LOGGED_OUT: "Logged out",
    EXPIRED: "Expired",
    TERMINATED: "Terminated",
    REVOKED: "Revoked",
};

export const ENDED_STATUS_OPTIONS = ENDED_STATUSES.map(status => ({
    value: status,
    label: STATUS_LABELS[status],
}));

/** The badge for a status. A status the backend adds later reads as neutral. */
export function sessionStatusBadge(status: string): {
    label: string;
    tone: BadgeTone;
} {
    const label =
        STATUS_LABELS[status as SessionStatus] ?? humanizeEnum(status);
    return { label, tone: status === "ACTIVE" ? "success" : "neutral" };
}

const REASON_LABELS: Record<SessionEndedReason, string> = {
    LOGOUT: "Signed out",
    IDLE_OR_MAX_LIFETIME: "Idle or time limit reached",
    TERMINATED_BY_ADMIN: "Terminated by an admin",
    PASSWORD_RESET: "Password reset",
    PASSWORD_CHANGED: "Password changed",
    ACCOUNT_DISABLED: "Account disabled",
};

/** Why a session ended (AC-16); null when the backend recorded no reason. */
export function sessionEndedReasonLabel(reason: string | null): string | null {
    if (reason === null) return null;
    return REASON_LABELS[reason as SessionEndedReason] ?? humanizeEnum(reason);
}
