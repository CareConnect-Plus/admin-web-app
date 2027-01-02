"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { trainingApi } from "@/features/training/api/trainingApi";
import {
    askAgain,
    showCarer,
    trainingMutations,
} from "@/features/training/api/trainingQueries";
import type { MatrixDetail, Transcript } from "@/features/training/types";
import { readFresh } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";

/** The record behind a transcript that may be renewed has a course id. */
export const canRenew = (
    row: Transcript,
): row is Transcript & { courseId: string } =>
    Boolean(row.courseId) &&
    (row.status === "EXPIRING" || row.status === "EXPIRED");

/**
 * Starts a renewal (spec 0030 AC-16): the carer's old attempt is cleared. The
 * record is read again first, and a 409 means the server will not renew it,
 * whatever the record says.
 */
export function useRenewCourse(carerId: string) {
    const queryClient = useQueryClient();
    const renewing = useMutation(trainingMutations.renew(queryClient, carerId));
    const read = () => trainingApi.carer(carerId);

    const tooLate = async (now: MatrixDetail | null) => {
        if (now) await showCarer(queryClient, carerId, now);
        else askAgain(queryClient, "matrix");
        notify.warning(
            "This course can no longer be renewed",
            now ? "The page now shows the newest record." : undefined,
        );
    };

    return async (courseId: string, carer: string, course: string) => {
        const now = await readFresh(read);
        if (!now) return;
        if (
            !now.courses.some(row => row.courseId === courseId && canRenew(row))
        )
            return tooLate(now);

        let refused = false;
        const result = await sendOnce(
            async () => {
                try {
                    await renewing.mutateAsync(courseId);
                } catch (thrown) {
                    if (toApiClientError(thrown).status !== 409) throw thrown;
                    refused = true;
                }
            },
            () => askAgain(queryClient, "matrix"),
        );
        if (refused) return tooLate(await read().catch(() => null));
        if (result === "saved")
            notify.success(
                "Renewal started",
                `${carer} can take ${course} again.`,
            );
        else if (typeof result === "object") notify.error(result.refused);
    };
}
