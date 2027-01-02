"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { logDevCode } from "@/features/auth/challenge";
import type { Challenge } from "@/features/auth/types";
import {
    profileKeys,
    profileMutations,
    readProfile,
} from "@/features/profile/api/profileQueries";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * Turning email codes at sign in on or off (spec 0033 AC-5): ask the server,
 * which emails a code, then verify it. The switch shows the server's setting
 * throughout, so it moves only once a code is accepted.
 */
export function useEmailAuthController(isOn: boolean) {
    const queryClient = useQueryClient();
    const requesting = useMutation(profileMutations.requestMfaChange());
    // Kept while the dialog closes, so its text does not blank out.
    const [request, setRequest] = React.useState<{
        challenge: Challenge;
        enabled: boolean;
    } | null>(null);
    const [open, setOpen] = React.useState(false);
    // A code ended, and the setting is being read before anything is said.
    const [isChecking, setIsChecking] = React.useState(false);
    const isBusy = requesting.isPending || isChecking;

    const start = async () => {
        if (isBusy) return;
        const enabled = !isOn;
        try {
            const challenge = await requesting.mutateAsync({ enabled });
            logDevCode(challenge);
            setRequest({ challenge, enabled });
            setOpen(true);
        } catch (caught) {
            const { code, status, message } = toApiClientError(caught);
            if (code === "SESSION_ENDED") return; // That has its own toast.
            notify.error(message);
            // The setting here is out of date: NO_CHANGE or MFA_COMPULSORY.
            if (status === 409)
                void queryClient.invalidateQueries({
                    queryKey: profileKeys.me(),
                });
        }
    };

    const onVerified = () => {
        setOpen(false);
        notify.success(
            request?.enabled
                ? "Email authentication turned on"
                : "Email authentication turned off",
        );
    };

    /** An earlier try may have worked with its answer lost, so look first. */
    const onEnd = async () => {
        setOpen(false);
        setIsChecking(true);
        const profile = await readProfile(queryClient);
        setIsChecking(false);
        if (!profile) {
            notify.error(
                "We could not confirm if email authentication was changed",
                "Reload the page to see the setting.",
            );
        } else if (profile.mfaEnabled === request?.enabled) {
            onVerified();
        } else {
            notify.error(
                "Email authentication was not changed",
                "That code can no longer be used. Use the switch again to get a new one.",
            );
        }
    };

    return {
        start,
        isBusy,
        request,
        open,
        setOpen,
        onChallenge: (challenge: Challenge) =>
            setRequest(current => current && { ...current, challenge }),
        onVerified,
        onEnd: () => void onEnd(),
    };
}
