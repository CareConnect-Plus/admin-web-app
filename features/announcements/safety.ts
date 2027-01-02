import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";

/*
 * Checks that run just before an announcement is changed (spec 0026). They are
 * a safety net: only the server can close the gap between check and save.
 */

type Content = Pick<
    Announcement,
    "title" | "body" | "delivery" | "audience" | "audienceIds"
>;

const idsOf = ({ audienceIds }: Content) => audienceIds.toSorted().join();

/** The API may send an empty value as null, or leave it out. */
const same = (a: string | null | undefined, b: string | null | undefined) =>
    (a || null) === (b || null);

/** Whether the message, how it is sent and who gets it are still the same. */
export const sameContent = (a: Content, b: Content) =>
    same(a.title, b.title) &&
    same(a.body, b.body) &&
    same(a.delivery, b.delivery) &&
    same(a.audience, b.audience) &&
    idsOf(a) === idsOf(b);

/** The API may write the same moment another way. */
const sameMoment = (
    a: string | null | undefined,
    b: string | null | undefined,
) => (a ? Date.parse(a) : null) === (b ? Date.parse(b) : null);

/** Whether nothing the compose form edits has changed. */
export const sameAnnouncement = (a: Announcement, b: Announcement) =>
    a.status === b.status &&
    sameMoment(a.scheduledFor, b.scheduledFor) &&
    sameContent(a, b);

/**
 * The announcement a lost save may have made: the one written last, if several
 * match. A cancelled one never goes out, so it does not count.
 */
export const findRepeat = (
    announcements: readonly Announcement[],
    lost: AnnouncementInput,
) =>
    announcements
        .filter(a => a.status !== "CANCELLED" && sameContent(a, lost))
        .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .at(0) ?? null;

/** Only drafts and scheduled ones can change (`NOT_EDITABLE`). */
export const isEditable = ({ status }: Announcement) =>
    status === "DRAFT" || status === "SCHEDULED";

/** An earlier save went through, though its answer was lost. */
export function alreadySaved(now: Announcement, input: AnnouncementInput) {
    if (!sameContent(now, input)) return false;
    if (input.action === "SCHEDULE")
        return (
            now.status === "SCHEDULED" &&
            sameMoment(now.scheduledFor, input.scheduledFor)
        );
    return now.status === (input.action === "SEND" ? "SENT" : "DRAFT");
}
