"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { OTHER_REASON, STAFF_LIMITS } from "@/features/staff/rules";
import type { StaffStatusInput } from "@/features/staff/types";
import { toIsoDate } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";

export type StaffStatusValues = {
    reason: string | null;
    details: string;
    effectiveOn: string | null;
    notifyStaff: boolean;
};

/** Today in Lagos, whatever time zone the browser is in. */
export const todayInLagos = () => toIsoDate(new Date());

/**
 * Suspend or deactivate someone (spec 0012 AC-14, AC-15): why, from when, and
 * whether to email them. With `confirmFirst` the form waits in `waiting` until
 * `confirm` sends it, and nothing is sent before that.
 */
export function useStaffStatusController({
    confirmFirst,
    onSave,
}: {
    confirmFirst: boolean;
    onSave: (input: StaffStatusInput) => Promise<SaveResult>;
}) {
    const [waiting, setWaiting] = React.useState<StaffStatusInput | null>(null);
    /** Why the API refused. The form stays as it was typed. */
    const [refused, setRefused] = React.useState<string | null>(null);

    const send = async (input: StaffStatusInput) => {
        setRefused(null);
        const result = await onSave(input);
        if (typeof result === "object") setRefused(result.refused);
        return result;
    };

    const formik = useFormik<StaffStatusValues>({
        initialValues: {
            reason: null,
            details: "",
            effectiveOn: todayInLagos(),
            notifyStaff: true,
        },
        validationSchema: Yup.object({
            reason: Yup.string().nullable().required("Choose a reason"),
            details: Yup.string()
                .trim()
                .max(
                    STAFF_LIMITS.statusDetails,
                    `Use ${STAFF_LIMITS.statusDetails} characters or fewer`,
                )
                .when("reason", {
                    is: OTHER_REASON,
                    then: schema => schema.required("Say what the reason is"),
                }),
            effectiveOn: Yup.string()
                .nullable()
                .required("Choose the date this takes effect")
                .test(
                    "today or later",
                    "Choose today or a later date",
                    value => !value || value >= todayInLagos(),
                ),
        }),
        onSubmit: async values => {
            if (!values.reason || !values.effectiveOn) return;
            const details = values.details.trim();
            const input: StaffStatusInput = {
                reason: values.reason,
                ...(details ? { details } : {}),
                effectiveOn: values.effectiveOn,
                notifyStaff: values.notifyStaff,
            };
            if (confirmFirst) setWaiting(input);
            else await send(input);
        },
    });

    return {
        formik,
        refused,
        waiting,
        /** Closes the second step with nothing sent. */
        stepBack: () => setWaiting(null),
        /**
         * Sends what is waiting. A refusal closes the second step and shows on
         * the form; anything else not saved throws, which keeps it open.
         */
        confirm: async () => {
            if (!waiting) return;
            if ((await send(waiting)) === "kept")
                throw new Error("Nothing was saved");
        },
    };
}
