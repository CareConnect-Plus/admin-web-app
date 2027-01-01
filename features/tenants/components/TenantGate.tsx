"use client";

import type * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { Loaded } from "@/components/patterns/states";
import { tenantsQueries } from "@/features/tenants/api/tenantsQueries";
import type { TenantDetail } from "@/features/tenants/types";

/**
 * Loads the tenant a page is about. An unknown one is the not found page. A
 * form asks for a `fresh` one: it keeps the version it opens with, so that must
 * not be an old one from the cache.
 */
export function TenantGate({
    tenantId,
    fresh = false,
    children,
}: {
    tenantId: string;
    fresh?: boolean;
    children: (detail: TenantDetail) => React.ReactNode;
}) {
    const query = useQuery({
        ...tenantsQueries.detail(tenantId),
        refetchOnMount: fresh ? "always" : true,
    });
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400, an unknown one 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded
            query={query}
            label="this tenant"
            waiting={fresh && !query.isFetchedAfterMount}
        >
            {children}
        </Loaded>
    );
}
