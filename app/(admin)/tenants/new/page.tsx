import type { Metadata } from "next";

import { TenantFormScreen } from "@/features/tenants/components/TenantFormScreen";

export const metadata: Metadata = {
    title: "Provision new tenant",
};

/** Provision a tenant (spec 0029). */
export default function NewTenantPage() {
    return <TenantFormScreen />;
}
