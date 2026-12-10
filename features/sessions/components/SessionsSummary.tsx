"use client";

import { useQuery } from "@tanstack/react-query";

import { MetricCard, MetricGroup } from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { sessionsQueries } from "@/features/sessions/api/sessionsQueries";
import { useSessionsPortal } from "@/features/sessions/hooks/useSessionsPortal";
import type { SessionSummary } from "@/features/sessions/types";

const CARDS: { key: keyof SessionSummary; label: string }[] = [
    { key: "activeSessions", label: "Active Sessions" },
    { key: "uniqueUsers", label: "Unique Users" },
    { key: "terminatedToday", label: "Sessions Terminated Today" },
];

/** The three stat cards above the session list (spec 0008 AC-1, AC-8). */
export function SessionsSummary() {
    const portal = useSessionsPortal();
    const query = useQuery(sessionsQueries.summary(portal));

    if (query.isError && !query.data) {
        return (
            <section
                aria-label="Session figures"
                className="border-border bg-card rounded-xl border shadow-xs"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the session figures"
                    className="py-8"
                />
            </section>
        );
    }

    return (
        <MetricGroup aria-label="Session figures">
            {CARDS.map(card => (
                <MetricCard
                    key={card.key}
                    label={card.label}
                    loading={query.isPending}
                    value={query.data?.[card.key] ?? 0}
                />
            ))}
        </MetricGroup>
    );
}
