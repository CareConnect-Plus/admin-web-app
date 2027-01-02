import type { Domain, Input, Portal, Schema } from "@/lib/api/types";

/*
 * Session Management domain types, built from the wire schemas (spec 0005).
 * The platform and tenant routes share these schemas. The lifecycle itself
 * belongs to feature 13; these unions only name the states.
 */

export const SESSION_STATUSES = [
    "ACTIVE",
    "LOGGED_OUT",
    "EXPIRED",
    "TERMINATED",
    "REVOKED",
] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_ENDED_REASONS = [
    "LOGOUT",
    "IDLE_OR_MAX_LIFETIME",
    "TERMINATED_BY_ADMIN",
    "PASSWORD_RESET",
    "PASSWORD_CHANGED",
    "ACCOUNT_DISABLED",
] as const;

export type SessionEndedReason = (typeof SESSION_ENDED_REASONS)[number];

/** The `status` query on the list: one state, every ended state, or all. */
export const SESSION_LIST_STATUSES = [
    "ALL",
    "ACTIVE",
    "ENDED",
    "LOGGED_OUT",
    "EXPIRED",
    "TERMINATED",
    "REVOKED",
] as const;

export type SessionListStatus = (typeof SESSION_LIST_STATUSES)[number];

/** The `scope` query. The platform portal never sends it (spec 0008 AC-1). */
export const SESSION_SCOPES = ["PLATFORM", "ALL"] as const;

export type SessionScope = (typeof SESSION_SCOPES)[number];

export type SessionUser = Domain<
    Schema<"SessionUser">,
    "fullName" | "avatarUrl"
>;

export type SessionRow = Domain<
    Schema<"SessionRow">,
    "roleName" | "device" | "ipAddress" | "tenantSlug",
    { status: SessionStatus; portal: Portal; user: SessionUser }
>;

export type SessionDetail = Domain<
    Schema<"SessionDetail">,
    | "roleName"
    | "device"
    | "userAgent"
    | "ipAddress"
    | "tenantSlug"
    | "expiresAt"
    | "endedAt"
    | "endedBy",
    {
        status: SessionStatus;
        endedReason: SessionEndedReason | null;
        portal: Portal;
        user: SessionUser;
    }
>;

/** The sessions stat cards. */
export type SessionSummary = Domain<Schema<"SessionSummary">>;

/** `null` puts the timeout back to the platform default. */
export type SessionTimeoutInput = Input<
    Schema<"TimeoutRequest">,
    { idleTimeoutMinutes: number | null }
>;

export type SessionTerminated = Domain<
    Schema<"Terminated">,
    never,
    { session: SessionDetail }
>;
