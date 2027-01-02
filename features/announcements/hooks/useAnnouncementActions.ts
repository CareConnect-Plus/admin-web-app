"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { announcementsApi } from "@/features/announcements/api/announcementsApi";
import {
    announcementsMutations,
    refreshAnnouncements,
    showAnnouncement,
} from "@/features/announcements/api/announcementsQueries";
import {
    repeatQuestion,
    sendQuestion,
} from "@/features/announcements/questions";
import {
    announcementLost,
    newAnnouncementSaved,
    selectLostAnnouncement,
} from "@/features/announcements/reducer/lostAnnouncementSlice";
import {
    alreadySaved,
    findRepeat,
    isEditable,
    sameAnnouncement,
    sameContent,
} from "@/features/announcements/safety";
import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";
import { plansQueries } from "@/features/plans/api/plansQueries";
import { tenantsQueries } from "@/features/tenants/api/tenantsQueries";
import { readFresh, useClash } from "@/hooks/useClash";
import { useQuestion } from "@/hooks/useQuestion";
import { toApiClientError } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { checkClash, decide, sendOnce, type SaveResult } from "@/lib/saving";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/** `closed`: the admin found it was saved already, and closed the form. */
export type AnnouncementResult = SaveResult | "closed";

function tellSaved({ action, scheduledFor }: AnnouncementInput) {
    if (action === "SEND")
        notify.success(
            "Announcement sent",
            "It is on its way to the chosen tenants.",
        );
    else if (action === "SCHEDULE" && scheduledFor)
        notify.success(
            "Announcement scheduled",
            `It will be sent on ${formatDateTime(scheduledFor)}.`,
        );
    else
        notify.success(
            "Draft saved",
            "It will not be sent until you choose to send it.",
        );
}

/** Why it cannot be cancelled any more. Null while it still can. */
const NOT_WAITING: Record<Announcement["status"], string | null> = {
    SCHEDULED: null,
    DRAFT: "This announcement is no longer scheduled",
    SENT: "This announcement was already sent",
    CANCELLED: "This announcement was already cancelled",
};

/**
 * Composing, editing, sending and cancelling an announcement (spec 0026). Every
 * change to a saved one reads it again first, and none is sent twice after a
 * lost answer. Sending always asks first. Render `ClashDialog` with
 * `clashDialog`, and `QuestionDialog` with `questionDialog`.
 */
export function useAnnouncementActions() {
    const queryClient = useQueryClient();
    const clash = useClash();
    const question = useQuestion();
    const dispatch = useAppDispatch();
    const lost = useAppSelector(selectLostAnnouncement);
    const saving = useMutation(announcementsMutations.save(queryClient));
    const sending = useMutation(announcementsMutations.send(queryClient));
    const cancelling = useMutation(announcementsMutations.cancel(queryClient));
    const recheck = () => void refreshAnnouncements(queryClient);

    /** From the lists the form's pickers loaded, if they did. */
    const nameOf = ({ audience }: AnnouncementInput, id: string) =>
        audience === "PLANS"
            ? queryClient
                  .getQueryData(plansQueries.list().queryKey)
                  ?.find(plan => plan.code === id)?.name
            : queryClient
                  .getQueryData(tenantsQueries.everyone().queryKey)
                  ?.find(tenant => tenant.id === id)?.name;

    /**
     * After a new announcement got no answer, looks for it before another one
     * is saved. `save` when there is nothing to worry about.
     */
    const checkRepeat = async (): Promise<"save" | "kept" | "closed"> => {
        if (!lost) return "save";
        const newest = await readFresh(
            announcementsApi.newest,
            undefined,
            "We could not check if your last announcement was saved.",
        );
        if (!newest) return "kept";
        const repeat = findRepeat(newest, lost);
        if (!repeat) return "save";
        const answer = await question.ask(repeatQuestion(repeat));
        if (answer === "confirm") return "save";
        if (answer === "closed") return "kept";
        recheck(); // So the page behind the form shows it.
        return "closed";
    };

    /**
     * `opened` is the announcement as the form started from it, null for a new
     * one. `onReload` starts the form again from the newest version.
     */
    const save = async (
        opened: Announcement | null,
        input: AnnouncementInput,
        onReload: (now: Announcement) => void,
    ): Promise<AnnouncementResult> => {
        if (input.action === "SEND") {
            const answer = await question.ask(
                sendQuestion(input, id => nameOf(input, id)),
            );
            if (answer !== "confirm") return "kept";
        }
        if (!opened) {
            const next = await checkRepeat();
            if (next !== "save") return next;
        }

        let unchanged = false;
        if (opened) {
            const newest = await checkClash({
                read: () => announcementsApi.detail(opened.id),
                found: now => {
                    if (alreadySaved(now, input)) return "none";
                    if (!isEditable(now)) return "reload";
                    return sameAnnouncement(now, opened) ? "none" : "ask";
                },
                ask: clash.ask,
                reload: now => {
                    void showAnnouncement(queryClient, now);
                    onReload(now);
                },
            });
            if (!newest) return "kept";
            if (alreadySaved(newest, input)) {
                await showAnnouncement(queryClient, newest);
                tellSaved(input);
                return "saved";
            }
            unchanged = sameContent(newest, input);
        }

        const send = async () => {
            try {
                // Nothing to save first, so this only sends what is there.
                if (opened && unchanged && input.action === "SEND")
                    await sending.mutateAsync(opened.id);
                else
                    await saving.mutateAsync({ id: opened?.id ?? null, input });
            } catch (thrown) {
                // It was sent or cancelled between our read and our save.
                if (toApiClientError(thrown).status === 409) recheck();
                throw thrown;
            }
        };
        const onNoAnswer = () => {
            if (!opened) dispatch(announcementLost(input));
            recheck();
        };
        const result = await sendOnce(send, onNoAnswer, {
            // Emails cannot be called back, so a server error while sending or
            // scheduling counts as a lost answer, as it does for money.
            money: input.action !== "DRAFT",
        });
        if (result === "saved") {
            if (!opened) dispatch(newAnnouncementSaved());
            tellSaved(input);
        }
        return result;
    };

    /** For a `ConfirmDialog`: rejects when it should stay open to try again. */
    const cancel = async (id: string) => {
        let overtaken = false;
        const result = await decide({
            read: () => announcementsApi.detail(id),
            takenBy: now => NOT_WAITING[now.status],
            title: reason => reason,
            show: async now => {
                overtaken = true;
                await showAnnouncement(queryClient, now);
            },
            send: () => cancelling.mutateAsync(id),
            recheck,
        });
        if (overtaken) return; // Told already, and the page shows why.
        if (result !== "saved") {
            if (typeof result === "object") notify.error(result.refused);
            throw new Error("Nothing was cancelled");
        }
        notify.success("Announcement cancelled", "It will not be sent.");
    };

    return {
        save,
        cancel,
        clashDialog: clash.dialog,
        questionDialog: question.dialog,
    };
}
