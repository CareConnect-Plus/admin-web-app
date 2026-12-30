import type { Metadata } from "next";
import { Suspense } from "react";

import {
    AdminsFallback,
    AdminsPageScreen,
} from "@/features/admins/components/AdminsScreen";

export const metadata: Metadata = {
    title: "Admin Management",
};

/** Platform admins, for Super Admins only (spec 0028). */
export default function AdminsPage() {
    return (
        <Suspense fallback={<AdminsFallback />}>
            <AdminsPageScreen />
        </Suspense>
    );
}
