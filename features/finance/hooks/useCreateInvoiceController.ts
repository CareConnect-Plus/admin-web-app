"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { InvoiceDraft } from "@/features/finance/components/invoices/InvoiceSheet";
import { SERVICE_TYPES } from "@/features/finance/stubs/invoices";
import { FINANCE_ADMIN, PATIENTS } from "@/features/finance/stubs/people";

export type InvoiceLineValues = {
    service: string | null;
    quantity: string;
    unitRate: string;
};

export type CreateInvoiceValues = {
    patientId: string | null;
    periodStart: string | null;
    periodEnd: string | null;
    dueDate: string | null;
    recipient: string | null;
    items: InvoiceLineValues[];
};

export const EMPTY_LINE: InvoiceLineValues = {
    service: null,
    quantity: "",
    unitRate: "",
};

/** Digits with an optional decimal point and kobo; commas are allowed. */
const toAmount = (text: string) => Number(text.replace(/,/g, ""));

const schema = Yup.object({
    patientId: Yup.string().nullable().required("Select a patient"),
    periodStart: Yup.string().nullable().required("Select the start date"),
    periodEnd: Yup.string()
        .nullable()
        .required("Select the end date")
        .test(
            "after-start",
            "The end date cannot be before the start date",
            (value, ctx) =>
                !value ||
                !ctx.parent.periodStart ||
                value >= ctx.parent.periodStart,
        ),
    dueDate: Yup.string()
        .nullable()
        .required("Select the payment due date")
        .test(
            "after-start",
            "The due date cannot be before the billing period starts",
            (value, ctx) =>
                !value ||
                !ctx.parent.periodStart ||
                value >= ctx.parent.periodStart,
        ),
    recipient: Yup.string()
        .nullable()
        .required("Choose who receives the invoice"),
    items: Yup.array()
        .of(
            Yup.object({
                service: Yup.string()
                    .nullable()
                    .required("Select a service type"),
                quantity: Yup.string()
                    .trim()
                    .required("Enter a quantity")
                    .matches(/^\d+$/, "Enter a whole number")
                    .test("positive", "Enter at least 1", value =>
                        value ? Number(value) >= 1 : true,
                    ),
                unitRate: Yup.string()
                    .trim()
                    .required("Enter the unit rate")
                    .test(
                        "amount",
                        "Enter an amount, such as 6000 or 6,000.00",
                        value =>
                            !value ||
                            /^\d{1,3}(,?\d{3})*(\.\d{1,2})?$/.test(value),
                    )
                    .test("positive", "Enter an amount above 0", value =>
                        value ? toAmount(value) > 0 : true,
                    ),
            }),
        )
        .min(1, "Add at least one service"),
});

const at = (isoDay: string) => `${isoDay}T00:00:00+01:00`;

/** The draft the invoice sheet shows for these values. */
function toDraft(values: CreateInvoiceValues): InvoiceDraft {
    const patient =
        PATIENTS.find(p => p.id === values.patientId) ?? PATIENTS[0];
    return {
        number: "INV-2026-0109", // STUB: the server assigns the number
        patient,
        recipient: values.recipient === "PATIENT" ? "PATIENT" : "FAMILY",
        periodStart: at(values.periodStart as string),
        periodEnd: at(values.periodEnd as string),
        dueDate: at(values.dueDate as string),
        issuedAt: new Date().toISOString(),
        items: values.items.map(line => {
            const type = SERVICE_TYPES.find(t => t.value === line.service);
            return {
                service: type?.label ?? "Service",
                unit: type?.unit ?? "unit",
                quantity: Number(line.quantity),
                unitRate: toAmount(line.unitRate),
            };
        }),
        generatedBy: FINANCE_ADMIN,
    };
}

/**
 * Generate Invoice: patient, billing period, due date, recipient and the
 * services. A valid submit opens the draft for review (`onReview`); nothing
 * is saved until the sheet's Save as Draft or Send Invoice.
 */
export function useCreateInvoiceController(
    onReview: (draft: InvoiceDraft) => void,
) {
    const formik = useFormik<CreateInvoiceValues>({
        initialValues: {
            patientId: null,
            periodStart: null,
            periodEnd: null,
            dueDate: null,
            recipient: null,
            items: [EMPTY_LINE],
        },
        validationSchema: schema,
        onSubmit: values => onReview(toDraft(values)),
    });

    return { formik, isLoading: formik.isSubmitting };
}
