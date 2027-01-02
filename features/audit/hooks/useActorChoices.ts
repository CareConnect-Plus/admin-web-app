"use client";

import { useQuery } from "@tanstack/react-query";

import { adminsQueries } from "@/features/admins/api/adminsQueries";
import type { PlatformAdmin } from "@/features/admins/types";
import { useCan } from "@/features/permissions/hooks/useCan";
import { isAccessDenied } from "@/lib/api/errors";

export type ActorChoice = { value: string; label: string };

/** The email, or failing that the admin ID, stands in for a missing name. */
const nameOf = ({ fullName, email, adminId }: PlatformAdmin) =>
    fullName || email || adminId || "Unnamed admin";

/** Everyone who joined, by name. People who share one also show their email. */
function toChoices(admins: readonly PlatformAdmin[]): ActorChoice[] {
    // Keyed by id: an admin added while the pages are read can come twice.
    const joined = [
        ...new Map(
            admins
                .filter(({ status }) => status !== "INVITED")
                .map(admin => [admin.id, admin]),
        ).values(),
    ];
    return joined
        .map(admin => {
            const name = nameOf(admin);
            const shared = joined.some(
                other => other.id !== admin.id && nameOf(other) === name,
            );
            return {
                value: admin.id,
                label:
                    shared && admin.email && admin.email !== name
                        ? `${name} (${admin.email})`
                        : name,
            };
        })
        .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Who the actor filter offers (spec 0020 AC-8), from the admin directory. Null
 * hides the filter: the directory is closed to this role or cannot be read,
 * and no actor is chosen. A chosen one is always offered, so it can be cleared.
 */
export function useActorChoices(
    chosen: string | null,
    enabled: boolean,
): ActorChoice[] | null {
    const mayRead = useCan("ACCESS_MANAGEMENT.read");
    const { data, error, isLoading } = useQuery({
        ...adminsQueries.everyone(),
        enabled: enabled && mayRead,
    });
    const known =
        mayRead && data && !isAccessDenied(error) ? toChoices(data) : null;
    if (!chosen || known?.some(({ value }) => value === chosen)) return known;
    return [
        ...(known ?? []),
        { value: chosen, label: isLoading ? "Loading…" : "Unknown actor" },
    ];
}
