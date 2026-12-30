import type { Metadata } from "next";
import { Suspense } from "react";

import {
    AnnouncementsFallback,
    AnnouncementsScreen,
} from "@/features/announcements/components/AnnouncementsScreen";

export const metadata: Metadata = {
    title: "Announcements",
};

/** Platform Announcements, on the platform portal (spec 0026). */
export default function AnnouncementsPage() {
    return (
        <Suspense fallback={<AnnouncementsFallback />}>
            <AnnouncementsScreen />
        </Suspense>
    );
}
