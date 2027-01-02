import type { Domain, Input, Portal, Schema } from "@/lib/api/types";

/*
 * User Management (admins and invites) domain types, built from the wire
 * schemas (spec 0005). The platform and tenant routes share these schemas.
 */

/** The doc types this as a plain `string`; `ACCOUNT_DISABLED` hints at `DISABLED`. */
export const ACCOUNT_STATUSES = [
    "ACTIVE", // ASSUMED: account status value
    "INVITED", // ASSUMED: account status value
    "DISABLED", // ASSUMED: account status value
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** The list endpoint returns pending invites only. */
export const INVITE_STATUSES = [
    "PENDING", // ASSUMED: invite status value
    "EXPIRED", // ASSUMED: invite status value
] as const;

export type InviteStatus = (typeof INVITE_STATUSES)[number];

export type AdminRow = Domain<
    Schema<"AdminRow">,
    "avatarUrl" | "lastLoginAt" | "roleId" | "roleName",
    { accountStatus: AccountStatus }
>;

export type AssignedUser = Domain<
    Schema<"AssignedUser">,
    "avatarUrl",
    { accountStatus: AccountStatus }
>;

export type PendingInvite = Domain<
    Schema<"PendingInvite">,
    "roleId" | "roleName",
    { status: InviteStatus }
>;

/** `devInviteLink` is dev only. */
export type InviteCreated = Domain<
    Schema<"InviteCreated">,
    "tenantSlug" | "roleId" | "roleName",
    { portal: Portal; devInviteLink?: string | null }
>;

export type TenantInviteInput = Input<Schema<"TenantInviteRequest">>;
export type PlatformInviteInput = Input<Schema<"PlatformInviteRequest">>;
export type AssignRoleInput = Input<Schema<"AssignRequest">>;

/**
 * One row of the admin table (`GET /sys/admins/directory`, spec 0028).
 * ASSUMED: the tenant table shows the same; its contract row (`AdminRow`) has
 * only the ACTIVE and INVITED statuses so far.
 */
export type PlatformAdmin = Domain<
    Schema<"PlatformAdminRow">,
    | "adminId"
    | "avatarUrl"
    | "fullName"
    | "email"
    | "roleId"
    | "roleName"
    | "lastLoginAt"
>;

export type PlatformAdminStatus = PlatformAdmin["status"];

export type AdminStatusChange = Exclude<PlatformAdminStatus, "INVITED">;

/** The three figures over the table (`GET /sys/admins/summary`). */
export type AdminCards = Domain<Schema<"AdminCards">>;

export type InvitedBy = Domain<Schema<"InvitedBy">, "email" | "avatarUrl">;
export type AdminInvitation = Domain<
    Schema<"AdminInvitation">,
    "sentAt" | "expiresAt"
>;
/** A suspension or deactivation waiting for its effective date. */
export type ScheduledStatus = Domain<
    Schema<"ScheduledStatus">,
    "reason" | "details" | "effectiveDate" | "createdByName"
>;

/**
 * One admin (`GET /sys/admins/{id}`). ASSUMED: a tenant's admin has the same;
 * the tenant contract has no detail endpoint yet.
 */
export type PlatformAdminDetail = Domain<
    Schema<"PlatformAdminDetail">,
    never,
    {
        admin: PlatformAdmin;
        /** Null for the first admin, who was not invited. */
        invitedBy: InvitedBy | null;
        /** Only while they are invited. */
        invitation: AdminInvitation | null;
        scheduledStatus: ScheduledStatus | null;
    }
>;

export type AdminEditInput = Input<Schema<"AdminEditInput">>;
export type AdminStatusInput = Input<Schema<"AdminStatusInput">>;
/** What the Suspend and Deactivate forms collect. */
export type AdminStatusReason = Omit<AdminStatusInput, "status">;

/** Whether the invitation email went out. Never holds the link itself. */
export type InvitationSent = { emailSent: boolean };
