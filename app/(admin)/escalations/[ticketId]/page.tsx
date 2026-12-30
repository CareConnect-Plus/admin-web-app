import type { Metadata } from "next";

import { EscalatedTicketDetailScreen } from "@/features/escalations/components/EscalatedTicketDetailScreen";

export const metadata: Metadata = {
    title: "Ticket detail",
};

/** One escalated support ticket, on the platform portal (spec 0027). */
export default async function EscalatedTicketPage(
    props: PageProps<"/escalations/[ticketId]">,
) {
    const { ticketId } = await props.params;
    return (
        <EscalatedTicketDetailScreen ticketId={decodeURIComponent(ticketId)} />
    );
}
