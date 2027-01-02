import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Notification template domain types, from the `/sys/notification-templates`
 * wire schemas (spec 0026).
 */

/**
 * ASSUMED: the server's "newest" template of a type is the one updated last,
 * not created last. Turn this on once the backend confirms it (spec 0026): it
 * shows which template is in use, and asks before an edit changes that.
 */
export const NEWEST_IS_LAST_UPDATED: boolean = false;

/** The wording of one automated email. */
export type NotificationTemplate = Domain<
    Schema<"Template">,
    "subject" | "body" | "updatedByName" | "updatedAt"
>;

export type TemplateType = NotificationTemplate["type"];

/** A saved email with example values in place of its merge fields. */
export type TemplatePreview = Domain<
    Schema<"TemplatePreview">,
    "subject" | "body"
>;

export type TemplateInput = Input<
    Schema<"TemplateInput">,
    { type: TemplateType }
>;
