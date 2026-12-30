import type { Metadata } from "next";
import { Suspense } from "react";

import {
    TenantsFallback,
    TenantsScreen,
} from "@/features/tenants/components/TenantsScreen";

export const metadata: Metadata = {
    title: "Tenant Management",
};

/** Every organisation on CareConnect, on the platform portal (spec 0029). */
export default function TenantsPage() {
    return (
        <Suspense fallback={<TenantsFallback />}>
            <TenantsScreen />
        </Suspense>
    );
}
