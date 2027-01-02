"use client";

import { useQuery } from "@tanstack/react-query";

import { rolesQueries } from "@/features/roles/api/rolesQueries";

export type RoleChoice = { id: string; name: string };
export type RoleChoices = {
    /** Every role, to filter by: an admin may still hold an inactive one. */
    all: readonly RoleChoice[];
    /** The ones an admin can be given. */
    active: readonly RoleChoice[];
    /** Why there is nothing to choose, while loading or after a failure. */
    hint?: string;
};

/** The platform has a handful of roles, so one large page holds them all. */
const ALL_ROLES = { status: "ALL", page: 0, size: 100 } as const;

/** The platform's roles, for the role filter and the admin form (spec 0028). */
export function useAdminRoles(): RoleChoices {
    const { data, isError } = useQuery(rolesQueries.list(ALL_ROLES));
    const all = data?.items ?? [];
    return {
        all,
        active: all.filter(({ status }) => status === "ACTIVE"),
        hint: data
            ? undefined
            : isError
              ? "We could not load the roles. Close this and try again."
              : "Loading roles…",
    };
}
