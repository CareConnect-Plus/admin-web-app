import type { components } from "@/lib/api/openapi";

/*
 * The bridge from the backend's wire types to the app's domain types (spec
 * 0005). `lib/api/openapi.d.ts` is generated from the committed snapshot by
 * `yarn api:types`; never edit it by hand. Every domain type for a typed
 * endpoint is built from `Schema<...>` through `Domain` or `Input`, so a
 * backend rename breaks the build instead of a screen.
 */

type Schemas = components["schemas"];

/** A wire schema from the snapshot, exactly as the generator wrote it. */
export type Schema<Name extends keyof Schemas> = Schemas[Name];

/** Flattens an intersection so editors show one plain object. */
type Simplify<T> = { [K in keyof T]: T[K] } & {};

/**
 * The constraint on `Overrides`: each key must exist on `T` and must not also
 * be listed in `Nullable`. A key that breaks either rule must be `never`,
 * which no real override is, so it fails to compile.
 */
type OverridesOf<O, T, Nullable = never> = {
    [K in keyof O]: K extends Nullable
        ? never
        : K extends keyof T
          ? unknown
          : never;
};

/**
 * A response type. The server sends every key, and empty values come as
 * `null`, so every key of `T` becomes present. Keys in `Nullable` become
 * `T[K] | null`, all others lose `null`. `Overrides` then replace their keys
 * verbatim, keeping their own optionality. Shallow: nested objects keep their
 * wire type unless overridden.
 */
export type Domain<
    T,
    Nullable extends keyof T = never,
    Overrides extends OverridesOf<Overrides, T, Nullable> = Record<
        never,
        never
    >,
> = Simplify<
    {
        [K in Exclude<keyof T, keyof Overrides>]-?: K extends Nullable
            ? NonNullable<T[K]> | null
            : NonNullable<T[K]>;
    } & Overrides
>;

/**
 * A request body. Keeps the wire's own required and optional split, and
 * `Overrides` replace keys verbatim. Shallow, like `Domain`.
 */
export type Input<
    T,
    Overrides extends OverridesOf<Overrides, T> = Record<never, never>,
> = Simplify<Omit<T, keyof Overrides> & Overrides>;

/** Which portal an admin works in: the wire values. */
export type Portal = NonNullable<Schema<"MeResponse">["portal"]>;

/** An ISO 8601 date and time. Formatted only at display, through `lib/format.ts`. */
export type IsoDateTime = string;
/** An ISO 8601 calendar date (`2026-11-30`). */
export type IsoDate = string;

/** UUIDs on the wire. */
export type UserId = string;
export type RoleId = string;
export type InviteId = string;
export type TenantId = string;
/** Not a UUID (`SES-C30C663C`). */
export type SessionId = string;

/**
 * One page of a list. The wire has only concrete pages (`PageRoleCard`,
 * `PageSessionRow`), so this is the one hand written generic; a type test
 * ties its keys to theirs. Whether `page` starts at 0 or 1 is unconfirmed.
 */
export type Page<T> = {
    items: T[];
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
};

/**
 * The error body every endpoint returns. `error` stays an open string: codes
 * grow, and callers match a few, never switch over all.
 */
export type ApiError = Domain<
    Schema<"ApiError">,
    never,
    { details?: Record<string, unknown> }
>;

/**
 * Error codes seen so far, all confirmed by the contract or the dev server
 * (spec 0002). Later features add theirs as they meet them.
 */
export const KNOWN_ERROR_CODES = [
    "UNAUTHORIZED",
    "PERMISSION_DENIED",
    "INVALID_CODE",
    "CODE_EXPIRED",
    "CHALLENGE_INVALID",
    "INVALID_CREDENTIALS",
    "TOO_MANY_ATTEMPTS",
    "ACCOUNT_DISABLED",
    "ACCOUNT_UNAVAILABLE",
    "ORGANISATION_SUSPENDED",
    "ORGANISATION_REQUIRED",
    "RESEND_TOO_SOON",
    "RESEND_LIMIT",
] as const;

export type KnownErrorCode = (typeof KNOWN_ERROR_CODES)[number];
