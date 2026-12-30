"use client";

import { selectPortal } from "@/features/auth/reducer/authSlice";
import { DashboardScreen } from "@/features/dashboard/components/DashboardScreen";
import { ComingSoonPage } from "@/features/shell/components/ComingSoonPage";
import { useAppSelector } from "@/redux/hook";

/**
 * The home page at "/". Tenant admins get the Operational Dashboard. The
 * Platform dashboard has its own endpoints and is not built yet.
 */
export function HomeScreen() {
    const portal = useAppSelector(selectPortal);
    if (portal === "PLATFORM") return <ComingSoonPage href="/" />;
    return <DashboardScreen />;
}
