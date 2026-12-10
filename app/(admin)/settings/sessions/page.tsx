import type { Metadata } from "next";

import { SessionsScreen } from "@/features/sessions/components/SessionsScreen";

export const metadata: Metadata = {
    title: "Session Management",
};

/** Session Management, on both portals (spec 0008). */
export default function SessionsPage() {
    return <SessionsScreen />;
}
