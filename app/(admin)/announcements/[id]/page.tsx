import type { Metadata } from "next";

import { AnnouncementDetailScreen } from "@/features/announcements/components/AnnouncementDetailScreen";

export const metadata: Metadata = {
    title: "Announcement detail",
};

/** One platform announcement (spec 0026). */
export default async function AnnouncementDetailPage(
    props: PageProps<"/announcements/[id]">,
) {
    const { id } = await props.params;
    return <AnnouncementDetailScreen id={decodeURIComponent(id)} />;
}
