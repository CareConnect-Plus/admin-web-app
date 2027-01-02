import type { Metadata } from "next";

import { TemplateFormScreen } from "@/features/notification-templates/components/TemplateFormScreen";
import { toTemplateType } from "@/features/notification-templates/templateTypes";

export const metadata: Metadata = {
    title: "Create template",
};

/** Create a notification template (spec 0026), of the type in `?type=`. */
export default async function NewNotificationTemplatePage(
    props: PageProps<"/notification-templates/new">,
) {
    const { type } = await props.searchParams;
    return <TemplateFormScreen type={toTemplateType(type)} />;
}
