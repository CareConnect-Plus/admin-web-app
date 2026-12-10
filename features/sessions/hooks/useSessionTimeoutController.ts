"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormik } from "formik";
import * as Yup from "yup";

import { sessionsMutations } from "@/features/sessions/api/sessionsQueries";
import { useShowSessionAsItIs } from "@/features/sessions/hooks/useTerminateSession";
import { useSessionsPortal } from "@/features/sessions/hooks/useSessionsPortal";
import type { SessionDetail } from "@/features/sessions/types";
import { messageOf, toApiClientError } from "@/lib/api/errors";
import { LIMITS } from "@/lib/limits";
import { notify } from "@/lib/notify";

export type TimeoutMode = "default" | "override";

export type SessionTimeoutValues = {
    mode: TimeoutMode;
    /** The number box, as typed. Kept when the radio changes (AC-13). */
    minutes: string;
};

export function timeoutRangeMessage(
    min: number = LIMITS.session.idleTimeoutMinutes.min,
    max: number = LIMITS.session.idleTimeoutMinutes.max,
) {
    return `Enter a timeout between ${min} and ${max} minutes.`;
}

const { min: MIN, max: MAX } = LIMITS.session.idleTimeoutMinutes;

/** A whole number from 5 to 720, checked only while Override is picked (AC-14). */
export const sessionTimeoutSchema = Yup.object({
    mode: Yup.mixed<TimeoutMode>().oneOf(["default", "override"]).required(),
    minutes: Yup.string().when("mode", {
        is: "override",
        then: schema =>
            schema.test("range", timeoutRangeMessage(), value => {
                const text = (value ?? "").trim();
                if (!/^\d+$/.test(text)) return false;
                const minutes = Number(text);
                return minutes >= MIN && minutes <= MAX;
            }),
    }),
});

/** The form as the server's session has it: the save baseline. */
export function toTimeoutValues(session: SessionDetail): SessionTimeoutValues {
    return {
        mode: session.idleTimeoutOverridden ? "override" : "default",
        minutes: String(session.idleTimeoutMinutes),
    };
}

/**
 * True when saving would change something. Picking Override with the
 * default's own number is a change (AC-14).
 */
export function isTimeoutDirty(
    values: SessionTimeoutValues,
    session: SessionDetail,
) {
    const baseline = toTimeoutValues(session);
    if (values.mode !== baseline.mode) return true;
    if (values.mode === "default") return false;
    return values.minutes.trim() !== baseline.minutes;
}

function numberOr(value: unknown, fallback: number) {
    return typeof value === "number" ? value : fallback;
}

/**
 * The "Session timeout duration" form on session details (spec 0008 AC-13,
 * AC-14, AC-17): Formik `mode` and `minutes`, saved with
 * `PATCH sessions/<id>/timeout`, `null` meaning the platform default.
 */
export function useSessionTimeoutController(session: SessionDetail) {
    const portal = useSessionsPortal();
    const queryClient = useQueryClient();
    const mutation = useMutation(
        sessionsMutations.timeout(queryClient, portal),
    );
    const showAsItIs = useShowSessionAsItIs(session.sessionId);

    const formik = useFormik<SessionTimeoutValues>({
        initialValues: toTimeoutValues(session),
        validationSchema: sessionTimeoutSchema,
        onSubmit: async (values, helpers) => {
            const minutes =
                values.mode === "default" ? null : Number(values.minutes);
            try {
                const saved = await mutation.mutateAsync({
                    sessionId: session.sessionId,
                    minutes,
                });
                helpers.resetForm({ values: toTimeoutValues(saved) });
                // It ended meanwhile: the ended view shows from the cache.
                if (saved.status !== "ACTIVE") return;
                notify.success(
                    "Session timeout updated",
                    `This session now signs out after ${saved.idleTimeoutMinutes} minutes of inactivity.`,
                );
            } catch (caught) {
                const error = toApiClientError(caught);
                if (error.code === "INVALID_TIMEOUT") {
                    helpers.setFieldTouched("minutes", true, false);
                    helpers.setFieldError(
                        "minutes",
                        timeoutRangeMessage(
                            numberOr(error.details?.min, MIN),
                            numberOr(error.details?.max, MAX),
                        ),
                    );
                    return;
                }
                if (error.code === "SESSION_NOT_ACTIVE") {
                    notify.info("This session has already ended.");
                    showAsItIs.refetch();
                    return;
                }
                if (error.code === "SESSION_NOT_FOUND") {
                    showAsItIs.gone();
                    return;
                }
                notify.error("Could not update timeout", messageOf(error));
            }
        },
    });

    return {
        formik,
        dirty: isTimeoutDirty(formik.values, session),
        isLoading: mutation.isPending,
    };
}
