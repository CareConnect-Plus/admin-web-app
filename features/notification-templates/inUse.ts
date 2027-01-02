import {
    TEMPLATE_TYPE_KEYS,
    TEMPLATE_TYPES,
} from "@/features/notification-templates/templateTypes";
import {
    NEWEST_IS_LAST_UPDATED,
    type NotificationTemplate,
    type TemplateInput,
    type TemplateType,
} from "@/features/notification-templates/types";
import type { Question } from "@/hooks/useQuestion";

/*
 * Which template each email uses, and what a save would change (spec 0026
 * AC-10 to AC-13). The server uses the newest one of a type, and sends nothing
 * without one.
 */

const ofType = (
    templates: readonly NotificationTemplate[],
    type: TemplateType,
) => templates.filter(template => template.type === type);

const timeOf = ({ updatedAt }: NotificationTemplate) =>
    updatedAt ? Date.parse(updatedAt) : -Infinity;

/** The templates of a type that share the latest time: one, unless unclear. */
function newestOf(
    templates: readonly NotificationTemplate[],
    type: TemplateType,
) {
    const found = ofType(templates, type);
    const latest = Math.max(...found.map(timeOf));
    return found.filter(template => timeOf(template) === latest);
}

/** The template in use for a type. Null when there is none, or it is unclear. */
export function templateInUse(
    templates: readonly NotificationTemplate[],
    type: TemplateType,
): NotificationTemplate | null {
    if (!NEWEST_IS_LAST_UPDATED) return null;
    const newest = newestOf(templates, type);
    return newest.length === 1 && newest[0].updatedAt ? newest[0] : null;
}

export const isInUse = (
    templates: readonly NotificationTemplate[],
    { id, type }: NotificationTemplate,
) => templateInUse(templates, type)?.id === id;

/** The types whose email is not being sent at all. */
export const missingTypes = (templates: readonly NotificationTemplate[]) =>
    TEMPLATE_TYPE_KEYS.filter(type => ofType(templates, type).length === 0);

/** What to ask before a save that changes which emails go out, or null. */
export function changeQuestion(
    /** Read again just now. */
    templates: readonly NotificationTemplate[],
    /** The template being edited, null for a new one. */
    opened: NotificationTemplate | null,
    input: TemplateInput,
): Question | null {
    // Its type as it is saved now, which someone else may have changed.
    const current =
        opened && (templates.find(({ id }) => id === opened.id) ?? opened);
    const others = templates.filter(({ id }) => id !== opened?.id);
    const takesOver = takeOverLine(templates, others, current, input);
    const leaves =
        current && current.type !== input.type
            ? leavingLine(templates, others, current)
            : null;
    const text = [takesOver, leaves].filter(Boolean).join(" ");
    if (!text) return null;
    return takesOver
        ? {
              title: "Replace the template in use?",
              text,
              confirmLabel: "Save and use it",
          }
        : {
              title: "Change which emails are sent?",
              text,
              confirmLabel: "Save anyway",
          };
}

/** The saved template becomes the newest of its type, in place of another. */
function takeOverLine(
    templates: readonly NotificationTemplate[],
    others: readonly NotificationTemplate[],
    current: NotificationTemplate | null,
    { type, name }: TemplateInput,
) {
    if (ofType(others, type).length === 0) return null;
    // A new one is the newest whichever way the server counts. An edited one is
    // only if it goes by the last update.
    if (current && !NEWEST_IS_LAST_UPDATED) return null;
    const before = templateInUse(templates, type);
    if (before && before.id === current?.id) return null;
    const emails = `${TEMPLATE_TYPES[type].label} emails will use ${name}`;
    return before
        ? `${emails} in place of ${before.name}.`
        : `${emails} from now on.`;
}

/** What the type it leaves falls back to. */
function leavingLine(
    templates: readonly NotificationTemplate[],
    others: readonly NotificationTemplate[],
    current: NotificationTemplate,
) {
    const { type, id } = current;
    const { label } = TEMPLATE_TYPES[type];
    if (ofType(others, type).length === 0)
        return `${label} emails will stop, because no other template has that type.`;
    const mayBeInUse = newestOf(templates, type).some(t => t.id === id);
    if (!NEWEST_IS_LAST_UPDATED || !mayBeInUse) return null;
    const next = isInUse(templates, current)
        ? templateInUse(others, type)
        : null;
    return `${label} emails will use ${next ? next.name : `another ${label} template`}.`;
}
