"use client";

import { useQuery } from "@tanstack/react-query";

import { useCan } from "@/features/permissions/hooks/useCan";
import { plansQueries } from "@/features/plans/api/plansQueries";

/**
 * Every plan, for a screen outside Subscription Plans. Plans have their own
 * permission, so an admin of that screen may not be `allowed` to read them;
 * the API is not asked then.
 */
export function usePlans() {
    const allowed = useCan("SUBSCRIPTION_BILLING.read");
    const query = useQuery({ ...plansQueries.list(), enabled: allowed });
    return { allowed, query, plans: query.data ?? [] };
}
