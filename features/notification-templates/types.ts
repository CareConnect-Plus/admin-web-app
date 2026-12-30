import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Notification template domain types, from the `/sys/notification-templates`
 * wire schemas (spec 0026).
 */

/** The wording of one automated email. */
export type NotificationTemplate = Domain<
    Schema<"Template">,
    "subject" | "body" | "updatedByName" | "updatedAt"
>;

export type TemplateType = NotificationTemplate["type"];

export type TemplateInput = Input<
    Schema<"TemplateInput">,
    { type: TemplateType }
>;
