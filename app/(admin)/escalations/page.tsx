import type { Metadata } from "next";
import { Suspense } from "react";

import {
    EscalatedTicketsFallback,
    EscalatedTicketsScreen,
} from "@/features/escalations/components/EscalatedTicketsScreen";

export const metadata: Metadata = {
    title: "Support",
};

/** Escalated (L3) support tickets, on the platform portal (spec 0027). */
export default function EscalationsPage() {
    return (
        <Suspense fallback={<EscalatedTicketsFallback />}>
            <EscalatedTicketsScreen />
        </Suspense>
    );
}
