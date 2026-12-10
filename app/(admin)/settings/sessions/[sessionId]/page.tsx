import type { Metadata } from "next";

import { SessionDetailScreen } from "@/features/sessions/components/SessionDetailScreen";

export const metadata: Metadata = {
    title: "Session details",
};

/** One session's details, on both portals (spec 0008 AC-10). */
export default async function SessionDetailPage(
    props: PageProps<"/settings/sessions/[sessionId]">,
) {
    const { sessionId } = await props.params;
    return <SessionDetailScreen sessionId={sessionId} />;
}
