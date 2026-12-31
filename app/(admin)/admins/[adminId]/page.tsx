import type { Metadata } from "next";

import { AdminDetailScreen } from "@/features/admins/components/AdminDetailScreen";

export const metadata: Metadata = {
    title: "Admin detail",
};

/** One admin of the signed in admin's portal (spec 0028). */
export default async function AdminPage(props: PageProps<"/admins/[adminId]">) {
    const { adminId } = await props.params;
    return <AdminDetailScreen adminId={decodeURIComponent(adminId)} />;
}
