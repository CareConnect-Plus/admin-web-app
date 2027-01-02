"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { mustBeSaved, refusedBy } from "@/features/finance/lib/act";
import { staffApi } from "@/features/staff/api/staffApi";
import {
    askAgain,
    showStaff,
    staffKeys,
    staffMutations,
} from "@/features/staff/api/staffQueries";
import { actOn } from "@/features/staff/lib/act";
import { ACTIVE_VISIT } from "@/features/staff/lib/refusals";
import {
    sameInvitation,
    sameStatus,
    staffName,
    statusMessage,
} from "@/features/staff/lib/staffRecords";
import type {
    Invitation,
    StaffDetail,
    StaffStatusInput,
} from "@/features/staff/types";
import { notify } from "@/lib/notify";

/**
 * The status and invitation actions on one person (spec 0012). Each takes the
 * person as they were when its dialog opened, and sends nothing when they have
 * changed since (AC-5).
 */
export function useStaffActions(id: string, closeDialog: () => void) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const suspending = useMutation(staffMutations.suspend(queryClient, id));
    const deactivating = useMutation(
        staffMutations.deactivate(queryClient, id),
    );
    const reactivating = useMutation(
        staffMutations.reactivate(queryClient, id),
    );
    const resending = useMutation(
        staffMutations.resendInvitation(queryClient, id),
    );
    const cancelling = useMutation(staffMutations.cancelInvitation(id));

    // The record is forgotten only once this page has gone, so the page never
    // shows a failed refresh or "not found" on the way out.
    const gone = React.useRef(false);
    React.useEffect(
        () => () => {
            if (!gone.current) return;
            queryClient.removeQueries({ queryKey: staffKeys.person(id) });
            askAgain(queryClient);
        },
        [queryClient, id],
    );
    const leave = () => {
        gone.current = true;
        router.push("/staff");
    };

    const act = (
        person: StaffDetail,
        same: (a: StaffDetail, b: StaffDetail) => boolean,
        send: () => Promise<unknown>,
    ) =>
        actOn({
            read: () => staffApi.detail(id),
            history: () => staffApi.activity(id),
            same: now => same(now, person),
            show: now => showStaff(queryClient, id, now),
            send,
            recheck: () => askAgain(queryClient),
            onTaken: closeDialog,
            onGone: () => {
                notify.warning(
                    "This person is no longer on your staff",
                    "Someone removed them, so nothing was changed.",
                );
                leave();
            },
        });

    /** Says what the API answered, never what we expected. */
    const changeStatus = async (
        person: StaffDetail,
        send: () => Promise<StaffDetail>,
    ) => {
        let now: StaffDetail | undefined;
        const result = await act(person, sameStatus, async () => {
            now = await refusedBy(ACTIVE_VISIT, send);
        });
        if (result === "saved" && now) {
            notify.success(...statusMessage(now));
            closeDialog();
        }
        return result;
    };

    const [resendBusy, setResendBusy] = React.useState(false);
    const resendRunning = React.useRef(false);

    return {
        suspend: (person: StaffDetail, input: StaffStatusInput) =>
            changeStatus(person, () => suspending.mutateAsync(input)),
        deactivate: (person: StaffDetail, input: StaffStatusInput) =>
            changeStatus(person, () => deactivating.mutateAsync(input)),
        /** Lifts a suspension, or cancels a scheduled change. */
        reactivate: async (person: StaffDetail) =>
            mustBeSaved(
                await changeStatus(person, () => reactivating.mutateAsync()),
            ),
        resendBusy,
        resend: async (person: StaffDetail) => {
            // A second click while one is being sent does nothing.
            if (resendRunning.current) return;
            resendRunning.current = true;
            setResendBusy(true);
            let sent: Invitation | undefined;
            const result = await act(person, sameInvitation, async () => {
                sent = await resending.mutateAsync();
            });
            resendRunning.current = false;
            setResendBusy(false);
            if (typeof result === "object") notify.error(result.refused);
            if (result !== "saved" || !sent) return;
            if (sent.emailSent)
                notify.success(
                    "Invitation resent",
                    "The earlier link no longer works.",
                );
            else
                notify.warning(
                    "No invitation email went out",
                    "Choose Resend invitation to try again.",
                );
        },
        cancelInvitation: async (person: StaffDetail) => {
            mustBeSaved(
                await act(person, sameInvitation, () =>
                    cancelling.mutateAsync(),
                ),
            );
            notify.success(
                "Invitation cancelled",
                `The link sent to ${staffName(person.staff)} no longer works.`,
            );
            leave();
        },
    };
}
