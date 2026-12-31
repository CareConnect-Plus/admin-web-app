import type { Metadata } from "next";

import { OrganizationProfileScreen } from "@/features/settings/components/organization/OrganizationProfileScreen";

export const metadata: Metadata = { title: "Organization Profile" };

/** The organisation's own profile, on the tenant portal (spec 0032). */
export default function OrganizationProfilePage() {
    return <OrganizationProfileScreen />;
}
