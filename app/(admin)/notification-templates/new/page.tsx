import type { Metadata } from "next";

import { TemplateFormScreen } from "@/features/notification-templates/components/TemplateFormScreen";

export const metadata: Metadata = {
    title: "Create template",
};

/** Create a notification template (spec 0026). */
export default function NewNotificationTemplatePage() {
    return <TemplateFormScreen />;
}
