import type { Permission } from "@/features/permissions/types";
import type { RoleStatus } from "@/features/roles/types";
import type {
    Domain,
    Input,
    Portal,
    Schema,
    SessionId,
    UserId,
} from "@/lib/api/types";

/*
 * Auth domain types, built from the wire schemas (spec 0005). The server sends
 * every key and empty values as `null`, so keys are present and only the
 * listed ones are nullable.
 */

export const AUTH_STATUSES = [
    "MFA_REQUIRED",
    "AUTHENTICATED",
    "ORGANISATION_REQUIRED", // ASSUMED: may be an error code instead of a status
] as const;

export type AuthStatus = (typeof AUTH_STATUSES)[number];

export type LoginInput = Input<Schema<"LoginRequest">, { portal?: Portal }>;

/** `devCode` is dev only: the code, until the backend sends email. */
export type Challenge = Domain<
    Schema<"Challenge">,
    never,
    { devCode?: string | null }
>;

export type UserView = Domain<
    Schema<"UserView">,
    "tenantSlug",
    { portal: Portal }
>;

export type Tokens = Domain<
    Schema<"Tokens">,
    "trustedDeviceToken" | "trustedDeviceExpiresAt",
    { user: UserView }
>;

export type AuthResult = Domain<
    Schema<"AuthResult">,
    never,
    {
        status: AuthStatus;
        challenge: Challenge | null;
        session: Tokens | null;
    }
>;

export type AssignedRole = Domain<
    Schema<"AssignedRole">,
    never,
    { status: RoleStatus }
>;

/** One row of the module matrix. `module` stays a `string`: unknown keys can arrive. */
export type ModuleAccess = Domain<Schema<"ModuleAccess">>;

/** `GET /auth/me`: the signed in admin, as the API returns it. */
export type Me = Domain<
    Schema<"MeResponse">,
    "tenantSlug",
    {
        portal: Portal;
        assignedRole: AssignedRole;
        permissions: ModuleAccess[];
    }
>;

export type VerifyInput = Input<Schema<"VerifyRequest">>;
export type ResendInput = Input<Schema<"ChallengeRequest">>;
export type RefreshInput = Input<Schema<"RefreshRequest">>;
export type TokenInput = Input<Schema<"TokenRequest">>;
export type ResetPasswordInput = Input<Schema<"ResetPasswordRequest">>;
export type AcceptInviteInput = Input<Schema<"AcceptInviteRequest">>;
export type ForgotPasswordInput = Input<
    Schema<"ForgotPasswordRequest">,
    { portal?: Portal }
>;

export type ResetView = Domain<Schema<"ResetView">>;
export type InviteView = Domain<
    Schema<"InviteView">,
    never,
    { portal: Portal }
>;

/** `devResetLinks` is dev only. */
export type MessageResponse = Domain<
    Schema<"MessageResponse">,
    never,
    { devResetLinks?: string[] | null }
>;

/**
 * The signed in admin, as the app stores it. Built only by `toAdminUser` from
 * a `Me`. Nothing branches on the role name, only on permissions and portal.
 */
export type AdminUser = {
    id: UserId;
    email: string;
    fullName: string;
    portal: Portal;
    tenantSlug: string | null;
    organisationName: string;
    sessionId: SessionId;
    role: AssignedRole;
    /** What this admin may see and do, flattened from the module matrix. */
    permissions: Permission[];
    canManageAccess: boolean;
};
