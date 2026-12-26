import type { Metadata } from "next";

import { TicketDetailScreen } from "@/features/support/components/detail/TicketDetailScreen";

export const metadata: Metadata = {
    title: "Ticket detail",
};

/** One support ticket and its actions (spec 0016). */
export default async function TicketDetailPage(
    props: PageProps<"/support/[ref]">,
) {
    const { ref } = await props.params;
    return <TicketDetailScreen ticketRef={decodeURIComponent(ref)} />;
}
