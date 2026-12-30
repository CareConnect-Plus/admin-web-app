import type { Metadata } from "next";

import { EditTenantScreen } from "@/features/tenants/components/TenantFormScreen";

export const metadata: Metadata = {
    title: "Edit tenant record",
};

/** Edit a tenant's organisation and primary contact (spec 0029). */
export default async function EditTenantPage(
    props: PageProps<"/tenants/edit/[tenantId]">,
) {
    const { tenantId } = await props.params;
    return <EditTenantScreen tenantId={decodeURIComponent(tenantId)} />;
}
