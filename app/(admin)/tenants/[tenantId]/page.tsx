import type { Metadata } from "next";
import { Suspense } from "react";

import { TenantDetailScreen } from "@/features/tenants/components/TenantDetailScreen";

export const metadata: Metadata = {
    title: "Tenant detail",
};

/** One tenant's record, subscription and renewal (spec 0029). */
export default async function TenantDetailPage(
    props: PageProps<"/tenants/[tenantId]">,
) {
    const { tenantId } = await props.params;
    return (
        <Suspense>
            <TenantDetailScreen tenantId={decodeURIComponent(tenantId)} />
        </Suspense>
    );
}
