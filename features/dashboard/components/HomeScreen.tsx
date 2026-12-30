"use client";

import { selectPortal } from "@/features/auth/reducer/authSlice";
import { DashboardScreen } from "@/features/dashboard/components/DashboardScreen";
import { PlatformDashboardScreen } from "@/features/dashboard/components/platform/PlatformDashboardScreen";
import { useAppSelector } from "@/redux/hook";

/**
 * The home page at "/". Tenant admins get the Operational Dashboard, and
 * Platform admins the cross tenant one (UI only until its endpoints exist).
 */
export function HomeScreen() {
    const portal = useAppSelector(selectPortal);
    if (portal === "PLATFORM") return <PlatformDashboardScreen />;
    return <DashboardScreen />;
}
