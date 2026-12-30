"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { Discharge } from "@/features/patients/types";
import { toIsoDate } from "@/lib/format";

export type DischargeValues = {
    reason: string | null;
    date: string | null;
    note: string;
};

/** Discharge Patient: why, when and a summary. `minDate` is the registration day. */
export function useDischargeController({
    minDate,
    onContinue,
}: {
    minDate: string;
    onContinue: (discharge: Discharge) => void;
}) {
    const formik = useFormik<DischargeValues>({
        initialValues: { reason: null, date: null, note: "" },
        validationSchema: Yup.object({
            reason: Yup.string()
                .nullable()
                .required("Choose a discharge reason"),
            date: Yup.string()
                .nullable()
                .required("Choose the discharge date")
                .test(
                    "range",
                    "Choose a date between registration and today",
                    value =>
                        !value ||
                        (value >= minDate && value <= toIsoDate(new Date())),
                ),
            note: Yup.string().trim().required("Enter a summary note"),
        }),
        onSubmit: ({ reason, date, note }) => {
            if (reason && date) onContinue({ reason, date, note: note.trim() });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}
