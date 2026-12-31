import type { Metadata } from "next";
import { Suspense } from "react";

import {
    AdminsFallback,
    AdminsPageScreen,
} from "@/features/admins/components/AdminsScreen";

export const metadata: Metadata = {
    title: "Admin Management",
};

/** The platform's admins for Super Admins, or a tenant's own (spec 0028). */
export default function AdminsPage() {
    return (
        <Suspense fallback={<AdminsFallback />}>
            <AdminsPageScreen />
        </Suspense>
    );
}
