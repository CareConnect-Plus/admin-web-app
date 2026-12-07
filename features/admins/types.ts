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
