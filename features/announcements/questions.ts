import { ANNOUNCEMENT_STATUS } from "@/features/announcements/labels";
import type {
    Announcement,
    AnnouncementInput,
    Delivery,
} from "@/features/announcements/types";
import type { Question } from "@/hooks/useQuestion";
import { LOCALE } from "@/lib/format";

/*
 * What is asked before an announcement goes out (spec 0026 AC-6, AC-7).
 */

const DELIVERY_TEXT: Record<Delivery, string> = {
    IN_APP: "in app message",
    EMAIL: "email",
    BOTH: "in app message and email",
};

/** The name of a plan code or a tenant id, or undefined when not known. */
export type NameOf = (id: string) => string | undefined;

/** Who receives it. Says how many were chosen when a name is not known. */
function audienceText(
    { audience, audienceIds }: AnnouncementInput,
    nameOf: NameOf,
) {
    const count = audienceIds.length;
    const names = audienceIds.flatMap(id => nameOf(id) ?? []);
    const known = names.length === count;
    if (audience === "PLANS")
        return known
            ? `tenants on ${new Intl.ListFormat(LOCALE).format(names)}`
            : `tenants on ${count} chosen plan${count === 1 ? "" : "s"}`;
    if (audience === "TENANTS")
        return known && count === 1
            ? names[0]
            : `${count} chosen tenant${count === 1 ? "" : "s"}`;
    return "all tenants";
}

export const sendQuestion = (
    input: AnnouncementInput,
    nameOf: NameOf,
): Question => ({
    title: "Send this announcement now?",
    // The form is checked first, so a delivery method is always chosen.
    text: `It goes to the active admins of ${audienceText(input, nameOf)} by ${DELIVERY_TEXT[input.delivery ?? "BOTH"]}. This cannot be undone.`,
    confirmLabel: "Send Now",
});

export const repeatQuestion = ({
    reference,
    status,
}: Announcement): Question => ({
    title: "This may have been saved already",
    text: `${reference} has the same title, message, delivery and audience, and its status is ${ANNOUNCEMENT_STATUS[status].label}. Going on makes a second one.`,
    cancelLabel: "Close the form",
    confirmLabel: "Go on anyway",
});
