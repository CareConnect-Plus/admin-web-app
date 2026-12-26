import type { Metadata } from "next";

import { SupportTicketsScreen } from "@/features/support/components/list/SupportTicketsScreen";

export const metadata: Metadata = {
    title: "Support tickets",
};

/** The support ticket queue (spec 0016). */
export default function SupportTicketsPage() {
    return <SupportTicketsScreen />;
}
