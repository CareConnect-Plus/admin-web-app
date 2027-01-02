import type { Domain, Input, Schema } from "@/lib/api/types";

/* The signed in admin's own account, built from the wire schemas (spec 0033). */

export type MyProfile = Domain<
    Schema<"MyProfile">,
    | "adminId"
    | "firstName"
    | "lastName"
    | "fullName"
    | "email"
    | "roleName"
    | "avatarUrl"
>;

/** One login, on this device or another, still open or ended. */
export type MyLogin = Domain<
    Schema<"MyLogin">,
    "sessionId" | "device" | "ipAddress" | "signedInAt" | "lastActivityAt"
>;

export type ChangePasswordInput = Input<Schema<"ChangePasswordInput">>;
export type MfaChangeInput = Input<Schema<"MfaChangeInput">>;
export type MfaCodeInput = Input<Schema<"MfaCodeInput">>;
