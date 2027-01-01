"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    DischargeInput,
    DischargeReason,
} from "@/features/patients/types";
import { toIsoDate } from "@/lib/format";

export type DischargeValues = {
    reason: DischargeReason | null;
    date: string | null;
    note: string;
};

/** Discharge Patient: why, when and a summary. `minDate` is the registration day. */
export function useDischargeController({
    minDate,
    onContinue,
}: {
    minDate: string;
    onContinue: (discharge: DischargeInput) => void;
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
            if (reason && date)
                onContinue({
                    reason,
                    dischargeDate: date,
                    summary: note.trim(),
                });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}
