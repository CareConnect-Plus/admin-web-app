"use client";

import type * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { Loaded } from "@/features/patients/components/PatientGate";
import { tenantsQueries } from "@/features/tenants/api/tenantsQueries";
import type { TenantDetail } from "@/features/tenants/types";

/** Loads the tenant a page is about. An unknown one is the not found page. */
export function TenantGate({
    tenantId,
    children,
}: {
    tenantId: string;
    children: (detail: TenantDetail) => React.ReactNode;
}) {
    const query = useQuery(tenantsQueries.detail(tenantId));
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400, an unknown one 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded query={query} label="this tenant">
            {children}
        </Loaded>
    );
}
