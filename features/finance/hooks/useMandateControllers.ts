"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { dayFromToday, todayInLagos } from "@/features/finance/lib/days";
import {
    BANK_TEXT_MAX,
    CONVERT_DUE_DAYS,
    amountRule,
    parseAmount,
} from "@/features/finance/rules";
import type { Frequency, MandateInput } from "@/features/finance/types";
import type { SaveResult } from "@/lib/saving";

const todayOrLater = (required: string) =>
    Yup.string()
        .nullable()
        .required(required)
        .test(
            "today or later",
            "Choose today or a later date", // ASSUMED:
            value => !value || value >= todayInLagos(),
        );
const bankText = (required: string) =>
    Yup.string()
        .trim()
        .required(required)
        .max(BANK_TEXT_MAX, `Use ${BANK_TEXT_MAX} characters or fewer`);

type MandateValues = {
    patientId: string | null;
    amount: string;
    frequency: Frequency | null;
    bankName: string;
    accountName: string;
    accountNumber: string;
    firstDebitOn: string | null;
};

/** The field a server message is about. Its words are all we have to go on. */
const fieldOf = (message: string): keyof MandateValues => {
    if (/account number|digit/i.test(message)) return "accountNumber";
    if (/account/i.test(message)) return "accountName";
    if (/bank/i.test(message)) return "bankName";
    if (/amount/i.test(message)) return "amount";
    if (/date|day/i.test(message)) return "firstDebitOn";
    return "patientId";
};

/** Register Mandate (AC-17). The full account number lives only here. */
export function useRegisterMandateController({
    onSave,
}: {
    onSave: (input: MandateInput) => Promise<SaveResult>;
}) {
    return useFormik<MandateValues>({
        initialValues: {
            patientId: null,
            amount: "",
            frequency: null,
            bankName: "",
            accountName: "",
            accountNumber: "",
            firstDebitOn: null,
        },
        validationSchema: Yup.object({
            patientId: Yup.string().nullable().required("Choose a patient"),
            amount: amountRule("Enter the amount"),
            frequency: Yup.string()
                .nullable()
                .required("Choose weekly or monthly"),
            bankName: bankText("Enter the bank name"),
            accountName: bankText("Enter the account name"),
            accountNumber: Yup.string()
                .trim()
                .required("Enter the account number")
                .matches(/^\d{10}$/, "Enter all 10 digits"),
            firstDebitOn: todayOrLater("Choose the first debit date"),
        }),
        onSubmit: async (values, helpers) => {
            const amount = parseAmount(values.amount);
            const { patientId, frequency, firstDebitOn } = values;
            if (!patientId || !frequency || !firstDebitOn || amount === null)
                return;
            const result = await onSave({
                patientId,
                amount,
                frequency,
                bankName: values.bankName.trim(),
                accountName: values.accountName.trim(),
                accountNumber: values.accountNumber.trim(),
                firstDebitOn,
            });
            if (typeof result === "object")
                helpers.setFieldError(fieldOf(result.refused), result.refused);
        },
    });
}

/** Converting a failed collection to an invoice: when it is due (AC-19). */
export function useConvertController({
    onSave,
}: {
    onSave: (dueDate: string) => Promise<SaveResult>;
}) {
    return useFormik<{ dueDate: string | null }>({
        initialValues: { dueDate: dayFromToday(CONVERT_DUE_DAYS) },
        validationSchema: Yup.object({
            dueDate: todayOrLater("Choose a due date"),
        }),
        onSubmit: async ({ dueDate }, helpers) => {
            if (!dueDate) return;
            const result = await onSave(dueDate);
            if (typeof result === "object")
                helpers.setFieldError("dueDate", result.refused);
        },
    });
}
