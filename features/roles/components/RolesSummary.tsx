"use client";

import { useQuery } from "@tanstack/react-query";

import { MetricCard, MetricGroup } from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { rolesQueries } from "@/features/roles/api/rolesQueries";
import type { RoleSummary } from "@/features/roles/types";

const CARDS: { key: keyof RoleSummary; label: string }[] = [
    { key: "totalRoles", label: "Total Roles" },
    { key: "assignedUsers", label: "Assigned Users" },
    { key: "activeRoles", label: "Active Roles" },
];

// The fields already warned about, so a re-render does not warn again.
const warned = new Set<keyof RoleSummary>();

/**
 * A figure, or null when the response lacks it. The summary's field names
 * are ASSUMED (spec 0007), so a missing one shows "–" and warns once in
 * development instead of passing for 0.
 */
function figure(summary: RoleSummary, key: keyof RoleSummary): number | null {
    const value = summary[key];
    if (typeof value === "number") return value;
    if (process.env.NODE_ENV !== "production" && !warned.has(key)) {
        warned.add(key);
        console.warn(`[roles] GET /roles/summary has no "${key}" number.`);
    }
    return null;
}

/** The three stat cards above the role list (spec 0007 AC-1, AC-4). */
export function RolesSummary() {
    const query = useQuery(rolesQueries.summary());

    if (query.isError) {
        return (
            <section
                aria-label="Role figures"
                className="border-border bg-card rounded-xl border shadow-xs"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the role figures"
                    className="py-8"
                />
            </section>
        );
    }

    return (
        <MetricGroup aria-label="Role figures">
            {CARDS.map(card => (
                <MetricCard
                    key={card.key}
                    label={card.label}
                    loading={query.isPending}
                    value={query.data ? figure(query.data, card.key) : 0}
                />
            ))}
        </MetricGroup>
    );
}
