import type { Metadata } from "next";
import { Suspense } from "react";

import {
    NotificationTemplatesFallback,
    NotificationTemplatesScreen,
} from "@/features/notification-templates/components/NotificationTemplatesScreen";

export const metadata: Metadata = {
    title: "Notification templates",
};

/** Notification Templates, on the platform portal (spec 0026). */
export default function NotificationTemplatesPage() {
    return (
        <Suspense fallback={<NotificationTemplatesFallback />}>
            <NotificationTemplatesScreen />
        </Suspense>
    );
}
