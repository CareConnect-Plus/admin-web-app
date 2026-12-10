"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
    sessionsKeys,
    sessionsMutations,
} from "@/features/sessions/api/sessionsQueries";
import { useSessionsPortal } from "@/features/sessions/hooks/useSessionsPortal";
import { messageOf, toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * After a write fails because the session changed under us, show it as it
 * is now. A 404 drops the cached session, so the not found panel shows.
 */
export function useShowSessionAsItIs(sessionId: string) {
    const portal = useSessionsPortal();
    const queryClient = useQueryClient();
    const queryKey = sessionsKeys.detail(portal, sessionId);
    return {
        refetch: () => void queryClient.invalidateQueries({ queryKey }),
        gone: () => void queryClient.resetQueries({ queryKey }),
    };
}

/**
 * Terminate on session details (spec 0008 AC-11, AC-12, AC-17). Resolving
 * closes the confirm dialog; throwing keeps it open with the error toast.
 */
export function useTerminateSession(sessionId: string) {
    const portal = useSessionsPortal();
    const queryClient = useQueryClient();
    const mutation = useMutation(
        sessionsMutations.terminate(queryClient, portal),
    );
    const showAsItIs = useShowSessionAsItIs(sessionId);
    const [open, setOpen] = React.useState(false);

    const onConfirm = async () => {
        try {
            await mutation.mutateAsync(sessionId);
        } catch (caught) {
            const error = toApiClientError(caught);
            if (error.code === "SESSION_NOT_ACTIVE") {
                notify.info("This session has already ended.");
                showAsItIs.refetch();
                return;
            }
            if (error.code === "CANNOT_TERMINATE_OWN_SESSION") {
                notify.error("You cannot end your own session.");
                showAsItIs.refetch();
                return;
            }
            if (error.code === "SESSION_NOT_FOUND") {
                showAsItIs.gone();
                return;
            }
            notify.error("Could not terminate session", messageOf(error));
            throw error;
        }
        notify.success(
            "Session terminated successfully",
            "The user's session has been ended. They will need to sign in again to continue.",
        );
    };

    return {
        onTerminate: () => setOpen(true),
        confirmDialog: { open, onOpenChange: setOpen, onConfirm },
    };
}
