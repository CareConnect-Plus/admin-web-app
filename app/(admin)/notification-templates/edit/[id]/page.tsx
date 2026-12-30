import type { Metadata } from "next";

import { EditTemplateScreen } from "@/features/notification-templates/components/TemplateFormScreen";

export const metadata: Metadata = {
    title: "Edit template",
};

/** Edit a notification template (spec 0026). */
export default async function EditNotificationTemplatePage(
    props: PageProps<"/notification-templates/edit/[id]">,
) {
    const { id } = await props.params;
    return <EditTemplateScreen id={decodeURIComponent(id)} />;
}
