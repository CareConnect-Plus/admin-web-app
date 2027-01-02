"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { adminName } from "@/features/admins/adminStatus";
import { adminsApi } from "@/features/admins/api/adminsApi";
import {
    adminsKeys,
    adminsMutations,
    askAgain,
    showAdmin,
} from "@/features/admins/api/adminsQueries";
import type { AdminActions } from "@/features/admins/components/AdminDetailView";
import {
    ADMIN_REFUSALS,
    sameAccount,
    sameInvitation,
    sameStatus,
    statusMessage,
} from "@/features/admins/rules";
import type {
    InvitationSent,
    PlatformAdminDetail,
} from "@/features/admins/types";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { mustBeSaved, refusedBy } from "@/features/finance/lib/act";
import { useOwnRoleRefresh } from "@/features/roles/hooks/useOwnRoleRefresh";
import { messagesOf } from "@/features/staff/lib/refusals";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, decide, sendOnce } from "@/lib/saving";
import { useAppSelector } from "@/redux/hook";

const REFUSALS = messagesOf(ADMIN_REFUSALS);
const NOTHING_SCHEDULED = {
    NOTHING_SCHEDULED: "There is no scheduled change to cancel any more.",
};

/**
 * Everything a Super Admin can do to one admin (spec 0028). Each action takes
 * the admin as they were when its dialog opened. They are read again first,
 * and nothing is sent when they have changed since.
 */
export function usePlatformAdminActions(id: string) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const clash = useClash();
    const user = useAppSelector(selectUser);
    const { refreshIfOwn } = useOwnRoleRefresh();
    const updating = useMutation(adminsMutations.update(queryClient, id));
    const changing = useMutation(adminsMutations.setStatus(queryClient, id));
    const unscheduling = useMutation(
        adminsMutations.cancelScheduled(queryClient, id),
    );
    const resending = useMutation(
        adminsMutations.resendInvitation(queryClient, id),
    );
    const cancelling = useMutation(adminsMutations.cancelInvitation(id));

    // The record is forgotten only once this page has gone, so the page never
    // shows a failed refresh or "not found" on the way out.
    const gone = React.useRef(false);
    React.useEffect(
        () => () => {
            if (!gone.current) return;
            queryClient.removeQueries({ queryKey: adminsKeys.detail(id) });
            askAgain(queryClient);
        },
        [queryClient, id],
    );
    const leave = () => {
        gone.current = true;
        router.push("/admins");
    };
    const onGone = () => {
        notify.warning(
            "This admin is no longer on the list",
            "Someone removed them, so nothing was changed.",
        );
        leave();
    };
    const read = () => adminsApi.detail(id);
    const recheck = () => askAgain(queryClient);

    const act = (
        seen: PlatformAdminDetail,
        same: (a: PlatformAdminDetail, b: PlatformAdminDetail) => boolean,
        send: () => Promise<unknown>,
        close: () => void = () => {},
    ) =>
        decide({
            read,
            // The API does not say who made the last change.
            takenBy: now => (same(now, seen) ? null : "someone else"),
            show: async now => {
                await showAdmin(queryClient, id, now);
                close();
            },
            send,
            recheck,
            title: who => `Already changed by ${who}`,
            onGone,
        });

    const actions: AdminActions = {
        edit: async (seen, { fullName, roleId }, { reload, close }) => {
            const removed = (now: PlatformAdminDetail) =>
                now.admin.status === "DEACTIVATED";
            const newest = await checkClash({
                read,
                found: now =>
                    removed(now)
                        ? "reload"
                        : sameAccount(now, seen)
                          ? "none"
                          : "ask",
                ask: clash.ask,
                reload: now => {
                    void showAdmin(queryClient, id, now);
                    // A deactivated admin has no form to go back to.
                    if (removed(now)) close();
                    else reload(now);
                },
                onGone,
            });
            if (!newest) return "kept";
            const result = await sendOnce(
                () =>
                    refusedBy(REFUSALS, () =>
                        updating.mutateAsync({ fullName, roleId }),
                    ),
                recheck,
            );
            if (result !== "saved") return result;
            // Your own role decides what you see, so read it again.
            if (user?.id === id) await refreshIfOwn(user.role.id);
            notify.success(
                "Admin updated successfully",
                "The admin’s details have been saved.",
            );
            return result;
        },

        changeStatus: async (seen, input, close) => {
            let now: PlatformAdminDetail | undefined;
            const result = await act(
                seen,
                sameStatus,
                async () => {
                    now = await changing.mutateAsync(input);
                },
                close,
            );
            if (result === "saved" && now)
                notify.success(...statusMessage(now, input.status));
            return result;
        },

        cancelScheduled: async (seen, close) => {
            const result = await act(
                seen,
                sameStatus,
                () =>
                    refusedBy(NOTHING_SCHEDULED, () =>
                        unscheduling.mutateAsync(),
                    ),
                close,
            );
            if (typeof result === "object") recheck();
            mustBeSaved(result);
            notify.success(
                "Scheduled change cancelled",
                `${adminName(seen.admin)}’s access stays as it is.`,
            );
        },

        resend: async seen => {
            let sent: InvitationSent | undefined;
            const result = await act(seen, sameInvitation, async () => {
                sent = await resending.mutateAsync();
            });
            if (typeof result === "object") notify.error(result.refused);
            if (result !== "saved" || !sent) return;
            if (sent.emailSent)
                notify.success(
                    "Invitation resent",
                    "A new invitation link has been sent to their email address.",
                );
            else
                notify.warning(
                    "No invitation email went out",
                    "Choose Resend Invitation to try again.",
                );
        },

        cancelInvite: async (seen, close) => {
            mustBeSaved(
                await act(
                    seen,
                    sameInvitation,
                    () => cancelling.mutateAsync(),
                    close,
                ),
            );
            notify.success(
                "Invitation cancelled",
                `${adminName(seen.admin)} can no longer use the invitation link.`,
            );
            leave();
        },
    };

    return { actions, clash: clash.dialog };
}
